import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EstudianteService } from '../estudiante/estudiante.service.js';
import { aTexto, ahoraEnLima } from '../comun/fechas.js';
import {
  CalificadorService,
  horaTexto,
  intentoCerrado,
  isoLocal,
  limiteIntento,
  notaNumero,
  tipoLimpio,
  ventana,
} from './calificador.service.js';
import type { Cuestionario } from './calificador.service.js';
import { RespuestaDto } from './cuestionarios.dto.js';

type FilaCuestionario = Awaited<ReturnType<PrismaService['cuestionarios']['findFirstOrThrow']>>;
type FilaIntento = Awaited<ReturnType<PrismaService['estudiante_cuestionarios']['findFirstOrThrow']>>;

// Mezcla siempre igual para el mismo intento (así el orden no cambia si recarga la página)
function mezclar<T>(lista: T[], semilla: number) {
  let s = semilla;
  const azar = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

// Exámenes del estudiante (RecursoCuestionarioEController de Laravel)
@Injectable()
export class EstudianteCuestionariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly estudiante: EstudianteService,
    private readonly calificador: CalificadorService,
  ) {}

  async listar(idEstudiante: number, idGrupo: number, nroModulo: number) {
    await this.estudiante.miModulo(idEstudiante, idGrupo, nroModulo);
    const lecciones = await this.prisma.lecciones.findMany({
      where: { idGrupo, nroModulo, tipo: 'EXAMEN' },
      orderBy: { nombreLeccion: 'asc' },
    });
    const cuestionarios = await this.prisma.cuestionarios.findMany({
      where: { idLeccion: { in: lecciones.map((l) => l.idLeccion) } },
      orderBy: { idCuestionario: 'asc' },
    });
    const estados = await this.estados(idEstudiante, cuestionarios);
    return {
      lecciones: lecciones.map((l) => ({
        idLeccion: l.idLeccion,
        nombreLeccion: l.nombreLeccion,
        cuestionarios: cuestionarios
          .filter((c) => c.idLeccion === l.idLeccion)
          .map((c) => ({ ...this.publico(c), ...estados.get(c.idCuestionario)! })),
      })),
    };
  }

  // Portada del examen: indicaciones, mis intentos y si puedo empezar
  async detalle(idEstudiante: number, idCuestionario: number) {
    const { c, leccion } = await this.miCuestionario(idEstudiante, idCuestionario);
    const [grupo, estados] = await Promise.all([
      this.estudiante.grupoCompleto(leccion.idGrupo!),
      this.estados(idEstudiante, [c]),
    ]);
    return {
      grupo,
      leccion: { idLeccion: leccion.idLeccion, nombreLeccion: leccion.nombreLeccion, nroModulo: leccion.nroModulo },
      ...this.publico(c),
      ...estados.get(idCuestionario)!,
    };
  }

  // Empezar un intento (ingresar_examen de Laravel). Si ya hay uno en curso, se continúa ese.
  async empezar(idEstudiante: number, idCuestionario: number) {
    const { c } = await this.miCuestionario(idEstudiante, idCuestionario);
    const estado = (await this.estados(idEstudiante, [c])).get(idCuestionario)!;
    if (estado.enCurso) return { idEstCuestionario: estado.enCurso };
    if (!estado.puedeEmpezar) throw new ConflictException(estado.motivo ?? 'No puedes dar este examen ahora.');
    const intento = await this.prisma.estudiante_cuestionarios.create({
      data: { idEstudiante, idCuestionario, fechaCreacion: ahoraEnLima() },
    });
    return { idEstCuestionario: intento.idEstCuestionario };
  }

  // El intento: preguntas para responder o, si ya terminó, el resultado
  async intento(idEstudiante: number, idEstCuestionario: number) {
    const { intento, c } = await this.miIntento(idEstudiante, idEstCuestionario);
    const [preguntas, marcadas] = await Promise.all([
      this.calificador.preguntasConOpciones(c.idCuestionario),
      this.calificador.marcadas(idEstCuestionario),
    ]);
    const base = {
      idEstCuestionario,
      cuestionario: { ...this.publico(c), puntajeTotal: preguntas.reduce((s, p) => s + p.puntaje, 0) },
      inicio: isoLocal(intento.fechaCreacion),
    };

    if (!intentoCerrado(intento)) {
      const restante = Math.max(0, Math.floor((limiteIntento(c, intento).getTime() - ahoraEnLima().getTime()) / 1000));
      const ordenadas = c.preguntasAleatoria ? mezclar(preguntas, idEstCuestionario) : preguntas;
      return {
        ...base,
        estado: 'EN_CURSO' as const,
        segundosRestantes: restante,
        preguntas: ordenadas.map((p) => ({
          idPregunta: p.idPregunta,
          enunciado: p.enunciado,
          tipo: p.tipo,
          puntaje: p.puntaje,
          // sin decir cuál es la correcta
          opciones: p.opciones.map((o) => ({ idRespuesta: o.idRespuesta, texto: o.texto })),
          marcadas: marcadas.get(p.idPregunta) ?? [],
        })),
      };
    }

    // Terminado: como en Laravel, ve lo que marcó; si el docente lo permite, también qué era lo correcto
    const { resultado } = this.calificador.calificar(preguntas, marcadas);
    const ver = Boolean(c.verResultados);
    // mismo orden en que las vio
    const enOrden = c.preguntasAleatoria ? mezclar(preguntas, idEstCuestionario) : preguntas;
    return {
      ...base,
      estado: 'TERMINADO' as const,
      entrega: isoLocal(intento.fechaEntrega),
      nota: notaNumero(intento.nota),
      comentario: intento.comentario,
      verResultados: ver,
      preguntas: enOrden.map((p) => ({
        idPregunta: p.idPregunta,
        enunciado: p.enunciado,
        tipo: p.tipo,
        puntaje: p.puntaje,
        opciones: p.opciones.map((o) => ({ idRespuesta: o.idRespuesta, texto: o.texto, ...(ver ? { correcta: o.correcta } : {}) })),
        marcadas: marcadas.get(p.idPregunta) ?? [],
        ...(ver ? { bien: resultado.get(p.idPregunta) ?? false } : {}),
      })),
    };
  }

  // Se guarda cada respuesta apenas la marca (si se corta el internet o se acaba el tiempo, no se pierde)
  async responder(idEstudiante: number, idEstCuestionario: number, dto: RespuestaDto) {
    const { intento, c } = await this.miIntento(idEstudiante, idEstCuestionario);
    if (intentoCerrado(intento)) throw new ConflictException('Este intento ya terminó.');
    const pregunta = await this.prisma.cuestionario_preguntas.findUnique({ where: { idPregunta: dto.idPregunta } });
    if (!pregunta || pregunta.idCuestionario !== c.idCuestionario) throw new BadRequestException('La pregunta no es de este examen.');
    const opciones = await this.prisma.pregunta_respuestas.findMany({ where: { idPregunta: dto.idPregunta } });
    const ids = [...new Set(dto.respuestas)];
    if (ids.some((id) => !opciones.some((o) => o.idRespuesta === id))) {
      throw new BadRequestException('Opción no válida. Recarga la página.');
    }
    if (tipoLimpio(pregunta.tipoPreg) !== 'OPCION MÚLTIPLE' && ids.length > 1) {
      throw new BadRequestException('Esta pregunta admite una sola respuesta.');
    }
    await this.prisma.$transaction([
      this.prisma.estudiante_respuestacuestionario.deleteMany({ where: { idEstCuestionario, idPregunta: dto.idPregunta } }),
      this.prisma.estudiante_respuestacuestionario.createMany({
        data: ids.map((idRespuesta) => ({
          idEstCuestionario,
          idPregunta: dto.idPregunta,
          idRespuesta,
          fechaCreacion: ahoraEnLima(),
        })),
      }),
    ]);
    return { guardado: true };
  }

  // Entregar (guardar_cuestionario de Laravel): se califica sola
  async entregar(idEstudiante: number, idEstCuestionario: number) {
    const { intento, c } = await this.miIntento(idEstudiante, idEstCuestionario);
    if (!intentoCerrado(intento)) await this.calificador.cerrar(c, intento);
    return this.intento(idEstudiante, idEstCuestionario);
  }

  // ───────────── Ayudantes ─────────────

  private async miCuestionario(idEstudiante: number, idCuestionario: number) {
    const c = await this.prisma.cuestionarios.findUnique({ where: { idCuestionario } });
    if (!c) throw new NotFoundException('El examen no existe.');
    const leccion = await this.prisma.lecciones.findUnique({ where: { idLeccion: c.idLeccion } });
    if (!leccion?.idGrupo) throw new NotFoundException('El examen no existe.');
    await this.estudiante.miModulo(idEstudiante, leccion.idGrupo, leccion.nroModulo);
    return { c, leccion };
  }

  // Mi intento; si se le acabó el tiempo, se cierra y califica en este momento
  private async miIntento(idEstudiante: number, idEstCuestionario: number) {
    const crudo = await this.prisma.estudiante_cuestionarios.findUnique({ where: { idEstCuestionario } });
    if (!crudo) throw new NotFoundException('El intento no existe.');
    if (crudo.idEstudiante !== idEstudiante) throw new ForbiddenException('Este intento no es tuyo.');
    const { c } = await this.miCuestionario(idEstudiante, crudo.idCuestionario);
    const [intento] = await this.calificador.cerrarVencidos([crudo], [c]);
    return { intento, c };
  }

  // Cómo voy en cada examen: intentos, mejor nota y si puedo empezar
  private async estados(idEstudiante: number, cuestionarios: (FilaCuestionario & Cuestionario)[]) {
    const ids = cuestionarios.map((c) => c.idCuestionario);
    const [crudos, preguntas] = await Promise.all([
      this.prisma.estudiante_cuestionarios.findMany({
        where: { idEstudiante, idCuestionario: { in: ids } },
        orderBy: { idEstCuestionario: 'asc' },
      }),
      this.prisma.cuestionario_preguntas.findMany({
        where: { idCuestionario: { in: ids } },
        select: { idCuestionario: true, puntajeTD: true },
      }),
    ]);
    const intentos: FilaIntento[] = await this.calificador.cerrarVencidos(crudos, cuestionarios);

    return new Map(
      cuestionarios.map((c) => {
        const propios = intentos.filter((i) => i.idCuestionario === c.idCuestionario);
        const enCurso = propios.find((i) => !intentoCerrado(i));
        const notas = propios.map((i) => notaNumero(i.nota)).filter((n): n is number => n !== null);
        const deEste = preguntas.filter((p) => p.idCuestionario === c.idCuestionario);
        const v = ventana(c);
        let motivo: string | null = null;
        if (!deEste.length) motivo = 'El docente todavía no agregó preguntas.';
        else if (v === 'PRONTO') motivo = 'Todavía no está disponible.';
        else if (v === 'CERRADA') motivo = 'El plazo para dar este examen terminó.';
        else if (propios.length >= c.intentoDisponible) motivo = 'Ya usaste todos tus intentos.';
        return [
          c.idCuestionario,
          {
            preguntas: deEste.length,
            puntajeTotal: deEste.reduce((s, p) => s + p.puntajeTD, 0),
            intentosUsados: propios.length,
            mejorNota: notas.length ? Math.max(...notas) : null,
            enCurso: enCurso?.idEstCuestionario ?? null,
            puedeEmpezar: !enCurso && motivo === null,
            motivo: enCurso ? null : motivo,
            misIntentos: propios.map((i) => ({
              idEstCuestionario: i.idEstCuestionario,
              inicio: isoLocal(i.fechaCreacion),
              entrega: isoLocal(i.fechaEntrega),
              enCurso: !intentoCerrado(i),
              nota: notaNumero(i.nota),
              comentario: i.comentario,
            })),
          },
        ] as const;
      }),
    );
  }

  private publico(c: FilaCuestionario) {
    return {
      idCuestionario: c.idCuestionario,
      titulo: c.titulo,
      descripcion: c.descripcion,
      tipo: tipoLimpio(c.tipo),
      restringirFecha: Boolean(c.restringir_fecha),
      fechaInicio: c.fechaInicio ? aTexto(c.fechaInicio) : null,
      horaInicio: horaTexto(c.horaInicio),
      fechaFin: c.fechaFin ? aTexto(c.fechaFin) : null,
      horaFin: horaTexto(c.horaFin),
      minutos: c.timeDisponible,
      intentos: c.intentoDisponible,
      porPagina: c.preguntaPagina,
      volverAtras: Boolean(c.revisarPreguntas),
      ventana: ventana(c),
    };
  }
}

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DocenteService } from '../docente/docente.service.js';
import { GruposService } from '../grupos/grupos.service.js';
import { aFecha, aTexto, ahoraEnLima } from '../comun/fechas.js';
import { LeccionDto } from '../docente/dto/docente.dto.js';
import {
  aHora,
  CalificadorService,
  horaTexto,
  intentoCerrado,
  isoLocal,
  notaNumero,
  tipoLimpio,
  ventana,
} from './calificador.service.js';
import { CuestionarioDto, NotaIntentoDto, PreguntaDto } from './cuestionarios.dto.js';

type FilaCuestionario = Awaited<ReturnType<PrismaService['cuestionarios']['findFirstOrThrow']>>;

// Exámenes del docente (RecursoCuestionarioController de Laravel)
@Injectable()
export class DocenteCuestionariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly docente: DocenteService,
    private readonly grupos: GruposService,
    private readonly calificador: CalificadorService,
  ) {}

  // ───────────── Lecciones de examen y sus cuestionarios ─────────────

  async listar(idGrupo: number, nroModulo: number, idDocente: number) {
    await this.docente.grupoPropio(idGrupo, idDocente);
    const [lecciones, alumnos] = await Promise.all([
      this.prisma.lecciones.findMany({ where: { idGrupo, nroModulo, tipo: 'EXAMEN' }, orderBy: { nombreLeccion: 'asc' } }),
      this.docente.alumnosDelModulo(idGrupo, nroModulo),
    ]);
    const cuestionarios = await this.prisma.cuestionarios.findMany({
      where: { idLeccion: { in: lecciones.map((l) => l.idLeccion) } },
      orderBy: { idCuestionario: 'asc' },
    });
    const ids = cuestionarios.map((c) => c.idCuestionario);
    const [preguntas, intentos] = await Promise.all([
      this.prisma.cuestionario_preguntas.findMany({
        where: { idCuestionario: { in: ids } },
        select: { idCuestionario: true, puntajeTD: true },
      }),
      this.prisma.estudiante_cuestionarios.findMany({
        where: { idCuestionario: { in: ids } },
        select: { idCuestionario: true, idEstudiante: true },
      }),
    ]);

    return {
      alumnos: alumnos.length,
      lecciones: lecciones.map((l) => ({
        idLeccion: l.idLeccion,
        nombreLeccion: l.nombreLeccion,
        cuestionarios: cuestionarios
          .filter((c) => c.idLeccion === l.idLeccion)
          .map((c) => {
            const propias = preguntas.filter((p) => p.idCuestionario === c.idCuestionario);
            return {
              ...this.publico(c),
              preguntas: propias.length,
              puntajeTotal: propias.reduce((s, p) => s + p.puntajeTD, 0),
              rindieron: new Set(intentos.filter((i) => i.idCuestionario === c.idCuestionario).map((i) => i.idEstudiante)).size,
            };
          }),
      })),
    };
  }

  crearLeccion(idGrupo: number, nroModulo: number, dto: LeccionDto, idDocente: number) {
    return this.docente.crearLeccion(idGrupo, nroModulo, dto, idDocente, 'EXAMEN');
  }

  async crear(idLeccion: number, dto: CuestionarioDto, idDocente: number) {
    const leccion = await this.docente.leccionPropia(idLeccion, idDocente);
    if (leccion.tipo !== 'EXAMEN') throw new BadRequestException('Los exámenes van en lecciones de exámenes.');
    this.validar(dto);
    await this.tipoLibre(leccion.idGrupo!, leccion.nroModulo, dto.tipo);
    const c = await this.prisma.cuestionarios.create({
      data: { ...this.datos(dto), idLeccion, fechaCreacion: ahoraEnLima() },
    });
    return this.publico(c);
  }

  async editar(idCuestionario: number, dto: CuestionarioDto, idDocente: number) {
    const { leccion } = await this.propio(idCuestionario, idDocente);
    this.validar(dto);
    await this.tipoLibre(leccion.idGrupo!, leccion.nroModulo, dto.tipo, idCuestionario);
    const c = await this.prisma.cuestionarios.update({ where: { idCuestionario }, data: this.datos(dto) });
    return this.publico(c);
  }

  async eliminar(idCuestionario: number, idDocente: number) {
    await this.propio(idCuestionario, idDocente);
    const intentos = await this.prisma.estudiante_cuestionarios.count({ where: { idCuestionario } });
    if (intentos) {
      throw new ConflictException(
        `No se puede eliminar: ${intentos} ${intentos === 1 ? 'intento registrado' : 'intentos registrados'}. Elimina primero los intentos de los alumnos.`,
      );
    }
    // Las preguntas y opciones se borran en cascada
    await this.prisma.$transaction(async (tx) => {
      const preguntas = await tx.cuestionario_preguntas.findMany({ where: { idCuestionario }, select: { idPregunta: true } });
      await tx.pregunta_respuestas.deleteMany({ where: { idPregunta: { in: preguntas.map((p) => p.idPregunta) } } });
      await tx.cuestionario_preguntas.deleteMany({ where: { idCuestionario } });
      await tx.cuestionarios.delete({ where: { idCuestionario } });
    });
    return { mensaje: 'Examen eliminado.' };
  }

  // Examen con sus preguntas y los resultados de cada alumno (crear_cuestionario de Laravel)
  async detalle(idCuestionario: number, idDocente: number) {
    const { c, leccion } = await this.propio(idCuestionario, idDocente);
    const [grupo, preguntas, alumnos, crudos] = await Promise.all([
      this.grupos.detalle(leccion.idGrupo!),
      this.calificador.preguntasConOpciones(idCuestionario),
      this.docente.alumnosDelModulo(leccion.idGrupo!, leccion.nroModulo),
      this.prisma.estudiante_cuestionarios.findMany({ where: { idCuestionario }, orderBy: { idEstCuestionario: 'asc' } }),
    ]);
    const intentos = await this.calificador.cerrarVencidos(crudos, [c]);

    return {
      cuestionario: this.publico(c),
      leccion: { idLeccion: leccion.idLeccion, nombreLeccion: leccion.nombreLeccion, nroModulo: leccion.nroModulo },
      grupo: { idGrupo: grupo.idGrupo, nombreGrupo: grupo.nombreGrupo, curso: grupo.curso },
      puntajeTotal: preguntas.reduce((s, p) => s + p.puntaje, 0),
      preguntas,
      alumnos: alumnos.map((a) => {
        const propios = intentos.filter((i) => i.idEstudiante === a.estudiante.idEstudiante);
        const notas = propios.map((i) => notaNumero(i.nota)).filter((n): n is number => n !== null);
        return {
          estudiante: a.estudiante,
          mejorNota: notas.length ? Math.max(...notas) : null,
          intentos: propios.map((i) => ({
            idEstCuestionario: i.idEstCuestionario,
            inicio: isoLocal(i.fechaCreacion),
            entrega: isoLocal(i.fechaEntrega),
            enCurso: !intentoCerrado(i),
            nota: notaNumero(i.nota),
            comentario: i.comentario,
          })),
        };
      }),
    };
  }

  // ───────────── Preguntas ─────────────

  async crearPregunta(idCuestionario: number, dto: PreguntaDto, idDocente: number) {
    await this.propio(idCuestionario, idDocente);
    await this.sinIntentos(idCuestionario);
    const opciones = this.validarOpciones(dto);
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.cuestionario_preguntas.create({
        data: {
          preguntaEnunciadoTD: dto.enunciado,
          tipoPreg: dto.tipo,
          puntajeTD: dto.puntaje,
          idCuestionario,
          fechaCreacion: ahoraEnLima(),
        },
      });
      await tx.pregunta_respuestas.createMany({
        data: opciones.map((o, i) => ({
          idPregunta: p.idPregunta,
          enumerarTD: i + 1,
          opcionRespTD: o.texto,
          respuestaTD: o.correcta,
          fechaCreacion: ahoraEnLima(),
        })),
      });
    });
    return { mensaje: 'Pregunta agregada.' };
  }

  async editarPregunta(idPregunta: number, dto: PreguntaDto, idDocente: number) {
    const p = await this.preguntaPropia(idPregunta, idDocente);
    await this.sinIntentos(p.idCuestionario);
    const opciones = this.validarOpciones(dto);
    // Igual que Laravel: se reemplazan todas las opciones
    await this.prisma.$transaction(async (tx) => {
      await tx.cuestionario_preguntas.update({
        where: { idPregunta },
        data: { preguntaEnunciadoTD: dto.enunciado, tipoPreg: dto.tipo, puntajeTD: dto.puntaje },
      });
      await tx.pregunta_respuestas.deleteMany({ where: { idPregunta } });
      await tx.pregunta_respuestas.createMany({
        data: opciones.map((o, i) => ({
          idPregunta,
          enumerarTD: i + 1,
          opcionRespTD: o.texto,
          respuestaTD: o.correcta,
          fechaCreacion: ahoraEnLima(),
        })),
      });
    });
    return { mensaje: 'Pregunta actualizada.' };
  }

  async eliminarPregunta(idPregunta: number, idDocente: number) {
    const p = await this.preguntaPropia(idPregunta, idDocente);
    await this.sinIntentos(p.idCuestionario);
    await this.prisma.$transaction([
      this.prisma.pregunta_respuestas.deleteMany({ where: { idPregunta } }),
      this.prisma.cuestionario_preguntas.delete({ where: { idPregunta } }),
    ]);
    return { mensaje: 'Pregunta eliminada.' };
  }

  // ───────────── Intentos de los alumnos ─────────────

  // Respuestas que marcó un alumno en un intento
  async verIntento(idEstCuestionario: number, idDocente: number) {
    const { intento, c } = await this.intentoPropio(idEstCuestionario, idDocente);
    const [cerrado] = await this.calificador.cerrarVencidos([intento], [c]);
    const [preguntas, marcadas, estudiante] = await Promise.all([
      this.calificador.preguntasConOpciones(c.idCuestionario),
      this.calificador.marcadas(idEstCuestionario),
      this.prisma.estudiantes.findUnique({
        where: { idEstudiante: intento.idEstudiante },
        select: { idEstudiante: true, nomEst: true, fotoEst: true },
      }),
    ]);
    const { resultado } = this.calificador.calificar(preguntas, marcadas);
    return {
      estudiante,
      intento: {
        idEstCuestionario,
        inicio: isoLocal(cerrado.fechaCreacion),
        entrega: isoLocal(cerrado.fechaEntrega),
        enCurso: !intentoCerrado(cerrado),
        nota: notaNumero(cerrado.nota),
        comentario: intento.comentario,
      },
      preguntas: preguntas.map((p) => ({
        ...p,
        marcadas: marcadas.get(p.idPregunta) ?? [],
        correcta: resultado.get(p.idPregunta) ?? false,
      })),
    };
  }

  // Cambiar la nota a mano y dejar un comentario (act_cuestionarioest de Laravel)
  async notaIntento(idEstCuestionario: number, dto: NotaIntentoDto, idDocente: number) {
    const { intento } = await this.intentoPropio(idEstCuestionario, idDocente);
    if (!intentoCerrado(intento)) throw new ConflictException('El alumno todavía está dando este intento.');
    await this.prisma.estudiante_cuestionarios.update({
      where: { idEstCuestionario },
      data: { nota: dto.nota, comentario: dto.comentario ?? null },
    });
    return { mensaje: 'Nota actualizada.' };
  }

  // Borrar un intento para que el alumno pueda volver a darlo (estudiantecuestionario_destroy de Laravel)
  async eliminarIntento(idEstCuestionario: number, idDocente: number) {
    await this.intentoPropio(idEstCuestionario, idDocente);
    await this.prisma.$transaction([
      this.prisma.estudiante_respuestacuestionario.deleteMany({ where: { idEstCuestionario } }),
      this.prisma.estudiante_cuestionarios.delete({ where: { idEstCuestionario } }),
    ]);
    return { mensaje: 'Intento eliminado. El alumno puede volver a dar el examen.' };
  }

  // Copia la mejor nota de cada alumno al registro del módulo:
  // Examen final → columna Examen; Examen de recuperación → columna Recuperación.
  async pasarNotas(idCuestionario: number, idDocente: number) {
    const { c, leccion } = await this.propio(idCuestionario, idDocente);
    const tipo = tipoLimpio(c.tipo);
    if (tipo === 'PRÁCTICA') throw new BadRequestException('Las prácticas no se pasan al registro de notas.');
    const total = (await this.prisma.cuestionario_preguntas.findMany({ where: { idCuestionario } })).reduce(
      (s, p) => s + p.puntajeTD,
      0,
    );
    if (total !== 20) {
      throw new BadRequestException(`El examen suma ${total} puntos. Para pasarlo al registro debe sumar 20.`);
    }

    const detalle = await this.detalle(idCuestionario, idDocente);
    const conNota = detalle.alumnos.filter((a) => a.mejorNota !== null);
    if (!conNota.length) throw new BadRequestException('Ningún alumno terminó este examen todavía.');
    const alumnos = await this.docente.alumnosDelModulo(leccion.idGrupo!, leccion.nroModulo);
    const campo = tipo === 'EXAMEN FINAL' ? 'notaExamen' : 'notaRecuperacion';

    await this.prisma.$transaction(
      conNota.map((a) => {
        const modulo = alumnos.find((x) => x.estudiante.idEstudiante === a.estudiante.idEstudiante)!.modulo;
        return this.prisma.modulos.update({ where: { idModulo: modulo.idModulo }, data: { [campo]: a.mejorNota } });
      }),
    );
    const sinNota = detalle.alumnos.length - conNota.length;
    return {
      mensaje: `${conNota.length === 1 ? 'Se pasó 1 nota' : `Se pasaron ${conNota.length} notas`} a la columna ${
        tipo === 'EXAMEN FINAL' ? 'Examen' : 'Recuperación'
      }.${sinNota ? ` ${sinNota === 1 ? '1 alumno sin examen no se tocó' : `${sinNota} alumnos sin examen no se tocaron`}.` : ''}`,
    };
  }

  // ───────────── Ayudantes ─────────────

  private async propio(idCuestionario: number, idDocente: number) {
    const c = await this.prisma.cuestionarios.findUnique({ where: { idCuestionario } });
    if (!c) throw new NotFoundException('El examen no existe.');
    const leccion = await this.docente.leccionPropia(c.idLeccion, idDocente);
    return { c, leccion };
  }

  private async preguntaPropia(idPregunta: number, idDocente: number) {
    const p = await this.prisma.cuestionario_preguntas.findUnique({ where: { idPregunta } });
    if (!p) throw new NotFoundException('La pregunta no existe.');
    await this.propio(p.idCuestionario, idDocente);
    return p;
  }

  private async intentoPropio(idEstCuestionario: number, idDocente: number) {
    const intento = await this.prisma.estudiante_cuestionarios.findUnique({ where: { idEstCuestionario } });
    if (!intento) throw new NotFoundException('El intento no existe.');
    const { c } = await this.propio(intento.idCuestionario, idDocente);
    return { intento, c };
  }

  // Si ya hay alumnos que dieron el examen, cambiar preguntas alteraría sus notas
  private async sinIntentos(idCuestionario: number) {
    const n = await this.prisma.estudiante_cuestionarios.count({ where: { idCuestionario } });
    if (n) {
      throw new ConflictException(
        'Ya hay alumnos que dieron este examen, así que las preguntas no se pueden cambiar. Elimina sus intentos si necesitas corregirlas.',
      );
    }
  }

  // Igual que Laravel: un solo examen final y uno de recuperación (aquí, por módulo)
  private async tipoLibre(idGrupo: number, nroModulo: number, tipo: string, exceptoId?: number) {
    if (tipo === 'PRÁCTICA') return;
    const lecciones = await this.prisma.lecciones.findMany({
      where: { idGrupo, nroModulo, tipo: 'EXAMEN' },
      select: { idLeccion: true },
    });
    const otros = await this.prisma.cuestionarios.findMany({
      where: { idLeccion: { in: lecciones.map((l) => l.idLeccion) } },
      select: { idCuestionario: true, tipo: true },
    });
    if (otros.some((o) => tipoLimpio(o.tipo) === tipo && o.idCuestionario !== exceptoId)) {
      throw new ConflictException(
        tipo === 'EXAMEN FINAL'
          ? 'Ya existe un examen final en este módulo.'
          : 'Ya existe un examen de recuperación en este módulo.',
      );
    }
  }

  private validar(dto: CuestionarioDto) {
    if (!dto.restringirFecha) return;
    if (!dto.fechaInicio || !dto.horaInicio || !dto.fechaFin || !dto.horaFin) {
      throw new BadRequestException('Si restringes las fechas, completa desde cuándo y hasta cuándo está disponible.');
    }
    if (`${dto.fechaFin}T${dto.horaFin}` <= `${dto.fechaInicio}T${dto.horaInicio}`) {
      throw new BadRequestException('El cierre debe ser posterior a la apertura.');
    }
  }

  private validarOpciones(dto: PreguntaDto) {
    const opciones =
      dto.tipo === 'VERDADERO O FALSO'
        ? [
            { texto: 'VERDADERO', correcta: dto.opciones[0]?.correcta ?? false },
            { texto: 'FALSO', correcta: dto.opciones[1]?.correcta ?? false },
          ]
        : dto.opciones;
    const correctas = opciones.filter((o) => o.correcta).length;
    if (correctas === 0) throw new BadRequestException('Marca cuál es la respuesta correcta.');
    if (dto.tipo !== 'OPCION MÚLTIPLE' && correctas > 1) {
      throw new BadRequestException('Esta pregunta admite una sola respuesta correcta.');
    }
    const textos = opciones.map((o) => o.texto.toLowerCase());
    if (new Set(textos).size !== textos.length) throw new BadRequestException('Hay opciones repetidas.');
    return opciones;
  }

  private datos(dto: CuestionarioDto) {
    const r = dto.restringirFecha;
    return {
      titulo: dto.titulo,
      descripcion: dto.descripcion ?? null,
      tipo: dto.tipo,
      restringir_fecha: r,
      fechaInicio: r && dto.fechaInicio ? aFecha(dto.fechaInicio) : null,
      horaInicio: r ? aHora(dto.horaInicio) : null,
      fechaFin: r && dto.fechaFin ? aFecha(dto.fechaFin) : null,
      horaFin: r ? aHora(dto.horaFin) : null,
      timeDisponible: dto.minutos,
      intentoDisponible: dto.intentos,
      preguntaPagina: dto.porPagina,
      revisarPreguntas: dto.revisarPreguntas,
      verResultados: dto.verResultados,
      preguntasAleatoria: dto.aleatorio,
    };
  }

  private publico(c: FilaCuestionario) {
    return {
      idCuestionario: c.idCuestionario,
      idLeccion: c.idLeccion,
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
      revisarPreguntas: Boolean(c.revisarPreguntas),
      verResultados: Boolean(c.verResultados),
      aleatorio: Boolean(c.preguntasAleatoria),
      ventana: ventana(c),
    };
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { aTexto, ahoraEnLima } from '../comun/fechas.js';
import { resumenModulo } from '../comun/notas.js';
import { borrarArchivo, CARPETA_ENTREGAS, esAudio, MB } from '../docente/archivos.js';
import { finTardeTexto, ventanaTarea } from '../docente/tareas-comun.js';
import { NotificacionesService } from '../notificaciones/notificaciones.service.js';

const horaTexto = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(11, 16) : null);

type Recurso = {
  idRecurso: number;
  idLeccion: number;
  titulo: string;
  descripcion: string | null;
  fechaInicio: Date | null;
  horaInicio: Date | null;
  fechaFin: Date | null;
  horaFin: Date | null;
  archivo: string | null;
  respuesta: string;
  diasTarde: number;
  descuentoTarde: unknown;
};

type Criterio = { idCriterio: number; nombre: string; descripcion: string | null; puntaje: number };

type Subido = { filename: string; originalname: string; size: number } | undefined;

// Lo que ve y hace el estudiante (GrupoEstudianteController y RecursoEstudianteController de Laravel).
// Todo se filtra por el estudiante que inició sesión: solo ve sus propias notas, asistencia y entregas.
@Injectable()
export class EstudianteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly avisos: NotificacionesService,
  ) {}

  // ───────────── Mis cursos ─────────────

  // Grupos en los que estoy, con los módulos que llevo en cada uno y su nota final
  async misGrupos(idEstudiante: number) {
    const modulos = await this.misModulos(idEstudiante);
    const idsGrupo = [...new Set(modulos.map((m) => m.idGrupo))];
    const grupos = await this.prisma.grupos.findMany({ where: { idGrupo: { in: idsGrupo } } });
    const [cursos, docentes] = await Promise.all([
      this.prisma.cursos.findMany({
        where: { idCurso: { in: grupos.map((g) => g.idCurso) } },
        select: { idCurso: true, nomCur: true },
      }),
      this.prisma.docentes.findMany({
        where: { idDocente: { in: grupos.map((g) => g.idDocente) } },
        select: { idDocente: true, nomDoc: true, email: true, telDoc: true },
      }),
    ]);

    return grupos
      .map((g) => {
        const propios = modulos.filter((m) => m.idGrupo === g.idGrupo).sort((a, b) => a.nroModulo - b.nroModulo);
        return {
          idGrupo: g.idGrupo,
          nombreGrupo: g.nombreGrupo,
          curso: cursos.find((c) => c.idCurso === g.idCurso) ?? null,
          docente: docentes.find((d) => d.idDocente === g.idDocente) ?? null,
          modulos: propios.map((m) => {
            const r = resumenModulo(m);
            return { nroModulo: m.nroModulo, final: r.final, final2: r.final2, tieneNotas: r.tieneNotas };
          }),
          // para ordenar: el módulo más reciente primero
          ultimo: Math.max(...propios.map((m) => m.idModulo)),
        };
      })
      .sort((a, b) => b.ultimo - a.ultimo)
      .map(({ ultimo: _ultimo, ...g }) => g);
  }

  // ───────────── Un módulo: mis notas y mi asistencia ─────────────

  async modulo(idEstudiante: number, idGrupo: number, nroModulo: number) {
    const modulo = await this.miModulo(idEstudiante, idGrupo, nroModulo);
    const grupo = await this.grupoCompleto(idGrupo);

    const asistencias = await this.prisma.asistencias.findMany({
      where: { idGrupo, nroModulo },
      orderBy: { fecha: 'desc' },
    });
    const marcas = await this.prisma.detalle_asistencias.findMany({
      where: { idEstudiante, idAsistencia: { in: asistencias.map((a) => a.idAsistencia) } },
    });

    const registros = asistencias.map((a) => {
      const m = marcas.find((x) => x.idAsistencia === a.idAsistencia);
      return {
        fecha: aTexto(a.fecha),
        tema: a.observacion,
        estado: m?.estado ?? null,
        observacion: m?.observacion ?? null,
      };
    });
    const contar = (estado: string) => registros.filter((r) => r.estado === estado).length;

    return {
      grupo,
      nroModulo,
      otrosModulos: (await this.misModulos(idEstudiante))
        .filter((m) => m.idGrupo === idGrupo)
        .map((m) => m.nroModulo)
        .sort((a, b) => a - b),
      notas: resumenModulo(modulo),
      asistencia: {
        resumen: {
          clases: registros.length,
          asistencias: contar('ASISTENCIA'),
          tardanzas: contar('TARDANZA'),
          faltas: contar('FALTA'),
          justificadas: contar('JUSTIFICACIÓN'),
        },
        registros,
      },
    };
  }

  // ───────────── Lecciones y tareas ─────────────

  async tareas(idEstudiante: number, idGrupo: number, nroModulo: number) {
    await this.miModulo(idEstudiante, idGrupo, nroModulo);
    const lecciones = await this.prisma.lecciones.findMany({
      where: { idGrupo, nroModulo, tipo: 'TAREA' },
      orderBy: { nombreLeccion: 'asc' },
    });
    const recursos = await this.prisma.recursos.findMany({
      where: { idLeccion: { in: lecciones.map((l) => l.idLeccion) }, tipo: 'TAREA' },
      orderBy: { fechaCreacion: 'asc' },
    });
    const entregas = await this.prisma.entrega_tareas.findMany({
      where: { idEstudiante, idRecurso: { in: recursos.map((r) => r.idRecurso) } },
    });

    return {
      ahora: this.ahoraTexto(),
      lecciones: lecciones.map((l) => ({
        idLeccion: l.idLeccion,
        nombreLeccion: l.nombreLeccion,
        tareas: recursos
          .filter((r) => r.idLeccion === l.idLeccion)
          .map((r) => this.tareaConEntrega(r, entregas.find((e) => e.idRecurso === r.idRecurso))),
      })),
    };
  }

  // Una tarea con mi entrega (entrega_tarea / corregir_tarea de Laravel)
  async tarea(idEstudiante: number, idRecurso: number) {
    const { recurso, leccion } = await this.tareaMia(idEstudiante, idRecurso);
    const [grupo, entrega, criterios] = await Promise.all([
      this.grupoCompleto(leccion.idGrupo!),
      this.prisma.entrega_tareas.findFirst({ where: { idRecurso, idEstudiante } }),
      this.prisma.rubrica_criterios.findMany({ where: { idRecurso }, orderBy: [{ orden: 'asc' }, { idCriterio: 'asc' }] }),
    ]);
    const puntos = entrega?.fechaRevision ? await this.prisma.entrega_criterios.findMany({ where: { idEntregaTarea: entrega.idEntregaTarea } }) : [];
    const rubrica: Criterio[] = criterios.map((c) => ({ idCriterio: c.idCriterio, nombre: c.nombre, descripcion: c.descripcion, puntaje: Number(c.puntaje) }));
    return {
      ahora: this.ahoraTexto(),
      grupo,
      leccion: { idLeccion: leccion.idLeccion, nombreLeccion: leccion.nombreLeccion, nroModulo: leccion.nroModulo },
      ...this.tareaConEntrega(recurso, entrega ?? undefined),
      rubrica,
      puntos: puntos.map((p) => ({ idCriterio: p.idCriterio, puntos: Number(p.puntos) })),
    };
  }

  // Entregar por primera vez (store de Laravel)
  async entregar(idEstudiante: number, idRecurso: number, subido: Subido, comentario?: string) {
    const archivo = subido?.filename;
    try {
      const { recurso, leccion } = await this.tareaMia(idEstudiante, idRecurso);
      this.validarArchivo(recurso, subido);
      this.validarVentana(recurso);
      const previa = await this.prisma.entrega_tareas.findFirst({ where: { idRecurso, idEstudiante } });
      if (previa) throw new ConflictException('Ya entregaste esta tarea. Usa "Reemplazar entrega" para cambiarla.');
      const tarde = this.ventana(recurso) === 'TARDE';

      await this.prisma.entrega_tareas.create({
        data: {
          idRecurso,
          idEstudiante,
          fechaEntrega: ahoraEnLima(),
          comentarioEstudiante: comentario ?? '', // la columna no admite NULL
          archivoEntega: archivo!,
          tarde,
        },
      });
      this.avisarDocente(idEstudiante, recurso, leccion, tarde ? 'entregó tarde' : 'entregó');
      return { mensaje: tarde ? 'Tarea entregada fuera de plazo; quedó marcada como tardía.' : 'Tarea entregada.' };
    } catch (error) {
      borrarArchivo(CARPETA_ENTREGAS, archivo);
      throw error;
    }
  }

  // Reemplazar la entrega (update de Laravel). Ya calificada no se puede cambiar.
  async reemplazar(idEstudiante: number, idRecurso: number, subido: Subido, comentario?: string) {
    const archivo = subido?.filename;
    try {
      const { recurso, leccion } = await this.tareaMia(idEstudiante, idRecurso);
      this.validarArchivo(recurso, subido);
      const previa = await this.prisma.entrega_tareas.findFirst({ where: { idRecurso, idEstudiante } });
      if (!previa) throw new NotFoundException('Todavía no entregaste esta tarea.');
      if (previa.fechaRevision) {
        throw new ConflictException('Tu docente ya calificó esta entrega; ya no se puede reemplazar.');
      }
      // Si el docente la devolvió para corregir, se puede reenviar aunque el plazo haya terminado,
      // y no cuenta como tardía (conserva cómo fue la primera entrega)
      if (!previa.devuelta) this.validarVentana(recurso);
      const tarde = previa.devuelta ? previa.tarde : this.ventana(recurso) === 'TARDE';

      await this.prisma.entrega_tareas.update({
        where: { idEntregaTarea: previa.idEntregaTarea },
        data: { fechaEntrega: ahoraEnLima(), comentarioEstudiante: comentario ?? '', archivoEntega: archivo!, tarde, devuelta: false },
      });
      if (previa.archivoEntega !== archivo) borrarArchivo(CARPETA_ENTREGAS, previa.archivoEntega);
      this.avisarDocente(idEstudiante, recurso, leccion, previa.devuelta ? 'envió la corrección de' : 'reemplazó su entrega de');
      return { mensaje: previa.devuelta ? 'Corrección enviada. Tu docente la revisará.' : 'Entrega reemplazada.' };
    } catch (error) {
      borrarArchivo(CARPETA_ENTREGAS, archivo);
      throw error;
    }
  }

  // ───────────── Ayudantes ─────────────

  // Todos mis módulos (de todas mis matrículas)
  private async misModulos(idEstudiante: number) {
    const matriculas = await this.prisma.matriculas.findMany({
      where: { idEstudiante },
      select: { idMatricula: true },
    });
    return this.prisma.modulos.findMany({ where: { idMatricula: { in: matriculas.map((m) => m.idMatricula) } } });
  }

  // Mi módulo dentro de un grupo; si no estoy en él, no puedo ver nada
  async miModulo(idEstudiante: number, idGrupo: number, nroModulo: number) {
    const modulo = (await this.misModulos(idEstudiante)).find((m) => m.idGrupo === idGrupo && m.nroModulo === nroModulo);
    if (!modulo) throw new ForbiddenException('No estás matriculado en ese módulo.');
    return modulo;
  }

  private async tareaMia(idEstudiante: number, idRecurso: number) {
    const recurso = await this.prisma.recursos.findUnique({ where: { idRecurso } });
    if (!recurso || recurso.tipo !== 'TAREA') throw new NotFoundException('La tarea no existe.');
    const leccion = await this.prisma.lecciones.findUnique({ where: { idLeccion: recurso.idLeccion } });
    if (!leccion?.idGrupo) throw new NotFoundException('La tarea no existe.');
    await this.miModulo(idEstudiante, leccion.idGrupo, leccion.nroModulo);
    return { recurso, leccion };
  }

  async grupoCompleto(idGrupo: number) {
    const grupo = await this.prisma.grupos.findUnique({ where: { idGrupo } });
    if (!grupo) throw new NotFoundException('El grupo no existe.');
    const [curso, docente] = await Promise.all([
      this.prisma.cursos.findUnique({ where: { idCurso: grupo.idCurso }, select: { idCurso: true, nomCur: true } }),
      this.prisma.docentes.findUnique({
        where: { idDocente: grupo.idDocente },
        select: { idDocente: true, nomDoc: true, email: true, telDoc: true },
      }),
    ]);
    return { idGrupo, nombreGrupo: grupo.nombreGrupo, curso, docente };
  }

  // "2026-10-21T15:04:00" en hora de Lima
  ahoraTexto() {
    return ahoraEnLima().toISOString().slice(0, 19);
  }

  // Igual que isHoraActualEnRango de Laravel, más el plazo extra para entregas tardías.
  // Sin fecha de inicio no hay espera; sin fecha límite la tarea queda abierta.
  private ventana(r: Recurso) {
    return ventanaTarea(r, this.ahoraTexto());
  }

  // Aviso en la campana del docente (sin correo, para no llenarle la bandeja)
  private avisarDocente(idEstudiante: number, r: Recurso, leccion: { idGrupo: number | null }, verbo: string) {
    void (async () => {
      const [grupo, alumno] = await Promise.all([
        this.prisma.grupos.findUnique({ where: { idGrupo: leccion.idGrupo! }, select: { idDocente: true } }),
        this.prisma.estudiantes.findUnique({ where: { idEstudiante }, select: { nomEst: true } }),
      ]);
      if (!grupo) return;
      this.avisos.avisar([{ rol: 'DOCENTE', id: grupo.idDocente }], {
        titulo: `${alumno?.nomEst ?? 'Un alumno'} ${verbo} "${r.titulo}"`,
        enlace: `/mis-grupos/${leccion.idGrupo}/tareas/${r.idRecurso}`,
      });
    })().catch(() => undefined);
  }

  // Tarea oral → audio (hasta 10 MB). Tarea normal → PDF o Word (hasta 2 MB), como en Laravel.
  private validarArchivo(r: Recurso, subido: Subido) {
    const oral = r.respuesta === 'AUDIO';
    if (!subido) throw new BadRequestException(oral ? 'Graba o adjunta tu audio.' : 'Adjunta el archivo de tu tarea (PDF o Word, hasta 2 MB).');
    if (oral && !esAudio(subido.originalname)) throw new BadRequestException('Esta tarea se responde con un audio: grábalo o sube un MP3, M4A u OGG.');
    if (!oral && esAudio(subido.originalname)) throw new BadRequestException('Esta tarea se entrega en PDF o Word, no en audio.');
    if (!oral && subido.size > 2 * MB) throw new BadRequestException('El archivo pesa más de 2 MB.');
  }

  private validarVentana(r: Recurso) {
    const estado = this.ventana(r);
    if (estado === 'PRONTO') throw new BadRequestException('Esta tarea todavía no está disponible para entregar.');
    if (estado === 'CERRADA') throw new BadRequestException('El plazo de entrega de esta tarea ya terminó.');
  }

  private tareaConEntrega(
    r: Recurso,
    e?: {
      idEntregaTarea: number;
      fechaEntrega: Date;
      comentarioEstudiante: string;
      archivoEntega: string;
      fechaRevision: Date | null;
      nota: unknown;
      comentarioDocente: string | null;
      notaBase: unknown;
      tarde: boolean;
      devuelta: boolean;
      fechaDevolucion: Date | null;
      audioDocente: string | null;
    },
  ) {
    return {
      idRecurso: r.idRecurso,
      titulo: r.titulo,
      descripcion: r.descripcion,
      fechaInicio: r.fechaInicio ? aTexto(r.fechaInicio) : null,
      horaInicio: horaTexto(r.horaInicio),
      fechaFin: r.fechaFin ? aTexto(r.fechaFin) : null,
      horaFin: horaTexto(r.horaFin),
      archivo: r.archivo,
      respuesta: r.respuesta,
      ventana: this.ventana(r),
      diasTarde: r.diasTarde,
      descuentoTarde: Number(r.descuentoTarde),
      finTarde: finTardeTexto(r),
      entrega: e
        ? {
            fechaEntrega: e.fechaEntrega.toISOString().slice(0, 19),
            comentario: e.comentarioEstudiante || null,
            archivo: e.archivoEntega,
            fechaRevision: e.fechaRevision ? e.fechaRevision.toISOString().slice(0, 19) : null,
            nota: e.nota === null || e.nota === undefined ? null : Number(e.nota),
            comentarioDocente: e.comentarioDocente,
            notaBase: e.notaBase === null || e.notaBase === undefined ? null : Number(e.notaBase),
            tarde: e.tarde,
            devuelta: e.devuelta,
            fechaDevolucion: e.fechaDevolucion ? e.fechaDevolucion.toISOString().slice(0, 19) : null,
            audioDocente: e.audioDocente,
          }
        : null,
    };
  }
}

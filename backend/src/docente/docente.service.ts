import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { GruposService } from '../grupos/grupos.service.js';
import { aFecha, aTexto, ahoraEnLima } from '../comun/fechas.js';
import { escribirSubnotas, resumenModulo } from '../comun/notas.js';
import type { Subnotas } from '../comun/notas.js';
import { RangoFechasDto } from '../grupos/dto/grupo.dto.js';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import JSZip from 'jszip';
import { NotificacionesService } from '../notificaciones/notificaciones.service.js';
import { borrarArchivo, CARPETA_ENTREGAS, CARPETA_TAREAS, CARPETA_VOZ } from './archivos.js';
import { AsistenciaDto, DevolverDto, LeccionDto, NotasModuloDto, RevisionDto, TareaDto } from './dto/docente.dto.js';
import { leerRubrica, notaFinal } from './tareas-comun.js';

// "14:19" ⇄ columna TIME
const aHora = (texto?: string) => (texto ? new Date(`1970-01-01T${texto}:00Z`) : null);
const horaTexto = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(11, 16) : null);

// Lo que ve y hace el docente en sus grupos (GrupoDocenteController y RecursoController de Laravel).
// Cada método revisa que el grupo sea del docente que inició sesión.
@Injectable()
export class DocenteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grupos: GruposService,
    private readonly avisos: NotificacionesService,
  ) {}

  // ───────────── Grupos ─────────────

  async misGrupos(idDocente: number, buscar = '') {
    const texto = buscar.trim();
    const cursos = texto
      ? await this.prisma.cursos.findMany({ where: { nomCur: { contains: texto } }, select: { idCurso: true } })
      : [];
    const grupos = await this.prisma.grupos.findMany({
      where: {
        idDocente,
        ...(texto
          ? { OR: [{ nombreGrupo: { contains: texto } }, { idCurso: { in: cursos.map((c) => c.idCurso) } }] }
          : {}),
      },
      orderBy: { fechCreacionGru: 'desc' },
    });
    return this.grupos.completar(grupos);
  }

  async detalleGrupo(idGrupo: number, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    return this.grupos.detalle(idGrupo);
  }

  // ───────────── Notas ─────────────

  // Alumnos del módulo con sus notas (detalle_modulo_docente de Laravel)
  async notas(idGrupo: number, nroModulo: number, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    const alumnos = await this.alumnosDelModulo(idGrupo, nroModulo);
    return alumnos.map((a) => ({
      idModulo: a.modulo.idModulo,
      estudiante: a.estudiante,
      ...resumenModulo(a.modulo),
    }));
  }

  // Guarda las notas de todo el módulo de una vez.
  // Si un campo no viene, no se toca; si viene null, se borra.
  async guardarNotas(idGrupo: number, nroModulo: number, dto: NotasModuloDto, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    const propios = await this.prisma.modulos.findMany({
      where: { idGrupo, nroModulo, idModulo: { in: dto.notas.map((n) => n.idModulo) } },
      select: { idModulo: true },
    });
    if (propios.length !== new Set(dto.notas.map((n) => n.idModulo)).size) {
      throw new BadRequestException('Hay alumnos que no pertenecen a este módulo. Recarga la página.');
    }

    const sub = (v: number[] | null | undefined) =>
      v === undefined ? undefined : escribirSubnotas(v as Subnotas | null);

    await this.prisma.$transaction(
      dto.notas.map((n) =>
        this.prisma.modulos.update({
          where: { idModulo: n.idModulo },
          data: {
            ...(n.nota1 !== undefined ? { nota1: sub(n.nota1) } : {}),
            ...(n.nota2 !== undefined ? { nota2: sub(n.nota2) } : {}),
            ...(n.nota3 !== undefined ? { nota3: sub(n.nota3) } : {}),
            ...(n.notaExamen !== undefined ? { notaExamen: n.notaExamen } : {}),
            ...(n.notaRecuperacion !== undefined ? { notaRecuperacion: n.notaRecuperacion } : {}),
          },
        }),
      ),
    );
    return this.notas(idGrupo, nroModulo, idDocente);
  }

  // ───────────── Asistencia ─────────────

  async verAsistencia(idGrupo: number, nroModulo: number, rango: RangoFechasDto, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    return this.grupos.asistencia(idGrupo, nroModulo, rango);
  }

  async crearAsistencia(idGrupo: number, nroModulo: number, dto: AsistenciaDto, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    await this.fechaLibre(idGrupo, nroModulo, dto.fecha);
    await this.validarAlumnos(idGrupo, nroModulo, dto.detalles.map((d) => d.idEstudiante));

    return this.prisma.$transaction(async (tx) => {
      const asistencia = await tx.asistencias.create({
        data: { idGrupo, nroModulo, fecha: aFecha(dto.fecha), observacion: dto.observacion ?? null },
      });
      await tx.detalle_asistencias.createMany({
        data: dto.detalles.map((d) => ({
          idAsistencia: asistencia.idAsistencia,
          idEstudiante: d.idEstudiante,
          estado: d.estado,
          observacion: d.observacion ?? null,
        })),
      });
      return { idAsistencia: asistencia.idAsistencia };
    });
  }

  // Una asistencia con la marca de cada alumno (asistencia_edit de Laravel)
  async obtenerAsistencia(idAsistencia: number, idDocente: number) {
    const asistencia = await this.asistenciaPropia(idAsistencia, idDocente);
    const [alumnos, detalles] = await Promise.all([
      this.alumnosDelModulo(asistencia.idGrupo, asistencia.nroModulo),
      this.prisma.detalle_asistencias.findMany({ where: { idAsistencia } }),
    ]);
    return {
      idAsistencia,
      idGrupo: asistencia.idGrupo,
      nroModulo: asistencia.nroModulo,
      fecha: aTexto(asistencia.fecha),
      observacion: asistencia.observacion,
      detalles: alumnos.map((a) => {
        const d = detalles.find((x) => x.idEstudiante === a.estudiante.idEstudiante);
        return {
          estudiante: a.estudiante,
          estado: d?.estado ?? null,
          observacion: d?.observacion ?? null,
        };
      }),
    };
  }

  async actualizarAsistencia(idAsistencia: number, dto: AsistenciaDto, idDocente: number) {
    const asistencia = await this.asistenciaPropia(idAsistencia, idDocente);
    await this.fechaLibre(asistencia.idGrupo, asistencia.nroModulo, dto.fecha, idAsistencia);
    await this.validarAlumnos(asistencia.idGrupo, asistencia.nroModulo, dto.detalles.map((d) => d.idEstudiante));
    const existentes = await this.prisma.detalle_asistencias.findMany({ where: { idAsistencia } });

    await this.prisma.$transaction(async (tx) => {
      await tx.asistencias.update({
        where: { idAsistencia },
        data: { fecha: aFecha(dto.fecha), observacion: dto.observacion ?? null },
      });
      for (const d of dto.detalles) {
        const actual = existentes.find((e) => e.idEstudiante === d.idEstudiante);
        if (actual) {
          await tx.detalle_asistencias.update({
            where: { idDetalleAsistencia: actual.idDetalleAsistencia },
            data: { estado: d.estado, observacion: d.observacion ?? null },
          });
        } else {
          // Alumno que se matriculó después de tomar la asistencia
          await tx.detalle_asistencias.create({
            data: { idAsistencia, idEstudiante: d.idEstudiante, estado: d.estado, observacion: d.observacion ?? null },
          });
        }
      }
    });
    return { mensaje: 'Asistencia actualizada.' };
  }

  async eliminarAsistencia(idAsistencia: number, idDocente: number) {
    const asistencia = await this.asistenciaPropia(idAsistencia, idDocente);
    await this.prisma.$transaction([
      this.prisma.detalle_asistencias.deleteMany({ where: { idAsistencia } }),
      this.prisma.asistencias.delete({ where: { idAsistencia } }),
    ]);
    return { mensaje: `Asistencia del ${aTexto(asistencia.fecha).split('-').reverse().join('/')} eliminada.` };
  }

  // ───────────── Lecciones y tareas ─────────────

  async lecciones(idGrupo: number, nroModulo: number, idDocente: number) {
    await this.grupoPropio(idGrupo, idDocente);
    const [lecciones, alumnos] = await Promise.all([
      this.prisma.lecciones.findMany({ where: { idGrupo, nroModulo, tipo: 'TAREA' }, orderBy: { nombreLeccion: 'asc' } }),
      this.prisma.modulos.count({ where: { idGrupo, nroModulo } }),
    ]);
    const tareas = await this.prisma.recursos.findMany({
      where: { idLeccion: { in: lecciones.map((l) => l.idLeccion) }, tipo: 'TAREA' },
      orderBy: { fechaCreacion: 'asc' },
    });
    const entregas = await this.prisma.entrega_tareas.findMany({
      where: { idRecurso: { in: tareas.map((t) => t.idRecurso) } },
      select: { idRecurso: true, fechaRevision: true, devuelta: true },
    });

    return {
      alumnos,
      lecciones: lecciones.map((l) => ({
        idLeccion: l.idLeccion,
        nombreLeccion: l.nombreLeccion,
        tareas: tareas
          .filter((t) => t.idLeccion === l.idLeccion)
          .map((t) => {
            const propias = entregas.filter((e) => e.idRecurso === t.idRecurso);
            return {
              ...this.tareaPublica(t),
              entregadas: propias.length,
              // Las devueltas esperan al alumno, no al docente
              porRevisar: propias.filter((e) => !e.fechaRevision && !e.devuelta).length,
            };
          }),
      })),
    };
  }

  // tipo: 'TAREA' (lecciones de tareas) o 'EXAMEN' (lecciones de cuestionarios), igual que Laravel
  async crearLeccion(idGrupo: number, nroModulo: number, dto: LeccionDto, idDocente: number, tipo: 'TAREA' | 'EXAMEN' = 'TAREA') {
    await this.grupoPropio(idGrupo, idDocente);
    const existe = await this.prisma.modulos.count({ where: { idGrupo, nroModulo } });
    if (!existe) throw new BadRequestException('Ese módulo no tiene alumnos en este grupo.');
    return this.prisma.lecciones.create({ data: { nombreLeccion: dto.nombreLeccion, nroModulo, idGrupo, tipo } });
  }

  async editarLeccion(idLeccion: number, dto: LeccionDto, idDocente: number) {
    await this.leccionPropia(idLeccion, idDocente);
    return this.prisma.lecciones.update({ where: { idLeccion }, data: { nombreLeccion: dto.nombreLeccion } });
  }

  async eliminarLeccion(idLeccion: number, idDocente: number) {
    await this.leccionPropia(idLeccion, idDocente);
    const [recursos, cuestionarios] = await Promise.all([
      this.prisma.recursos.count({ where: { idLeccion } }),
      this.prisma.cuestionarios.count({ where: { idLeccion } }),
    ]);
    if (recursos) throw new ConflictException('La lección tiene tareas. Elimínalas primero.');
    if (cuestionarios) throw new ConflictException('La lección tiene exámenes. Elimínalos primero.');
    await this.prisma.lecciones.delete({ where: { idLeccion } });
    return { mensaje: 'Lección eliminada.' };
  }

  async crearTarea(idLeccion: number, dto: TareaDto, archivo: string | undefined, idDocente: number) {
    try {
      const leccion = await this.leccionPropia(idLeccion, idDocente);
      if (leccion.tipo !== 'TAREA') throw new BadRequestException('Las tareas van en lecciones de tareas, no de exámenes.');
      this.validarFechasTarea(dto);
      const rubrica = leerRubrica(dto.rubrica) ?? [];
      const tarea = await this.prisma.$transaction(async (tx) => {
        const t = await tx.recursos.create({
          data: { ...this.datosTarea(dto), tipo: 'TAREA', archivo: archivo ?? null, idLeccion, fechaCreacion: ahoraEnLima() },
        });
        if (rubrica.length) {
          await tx.rubrica_criterios.createMany({ data: rubrica.map((c, orden) => ({ ...c, idRecurso: t.idRecurso, orden })) });
        }
        return t;
      });
      this.avisarTareaNueva(tarea, leccion);
      return { ...this.tareaPublica(tarea), rubrica: await this.criteriosDe(tarea.idRecurso) };
    } catch (error) {
      borrarArchivo(CARPETA_TAREAS, archivo);
      throw error;
    }
  }

  async editarTarea(idRecurso: number, dto: TareaDto, archivo: string | undefined, idDocente: number) {
    try {
      const { tarea } = await this.tareaPropia(idRecurso, idDocente);
      this.validarFechasTarea(dto);
      const hayEntregas = await this.prisma.entrega_tareas.count({ where: { idRecurso } });
      if (dto.respuesta && dto.respuesta !== tarea.respuesta && hayEntregas) {
        throw new ConflictException('Ya hay entregas de esta tarea; no puedes cambiar si se responde con archivo o con audio.');
      }
      const rubrica = leerRubrica(dto.rubrica);
      const actuales = await this.criteriosDe(idRecurso);
      const cambiaRubrica =
        rubrica !== undefined &&
        JSON.stringify(rubrica.map((c) => [c.nombre, c.descripcion, c.puntaje])) !==
          JSON.stringify(actuales.map((c) => [c.nombre, c.descripcion, c.puntaje]));
      if (cambiaRubrica && actuales.length) {
        const usadas = await this.prisma.entrega_criterios.count({ where: { idCriterio: { in: actuales.map((c) => c.idCriterio) } } });
        if (usadas) throw new ConflictException('Ya calificaste entregas con esta rúbrica; no puedes cambiar sus criterios.');
      }
      const actualizada = await this.prisma.$transaction(async (tx) => {
        const t = await tx.recursos.update({
          where: { idRecurso },
          data: { ...this.datosTarea(dto), ...(archivo ? { archivo } : {}) },
        });
        if (cambiaRubrica) {
          await tx.rubrica_criterios.deleteMany({ where: { idRecurso } });
          if (rubrica.length) await tx.rubrica_criterios.createMany({ data: rubrica.map((c, orden) => ({ ...c, idRecurso, orden })) });
        }
        return t;
      });
      if (archivo) borrarArchivo(CARPETA_TAREAS, tarea.archivo);
      return { ...this.tareaPublica(actualizada), rubrica: await this.criteriosDe(idRecurso) };
    } catch (error) {
      borrarArchivo(CARPETA_TAREAS, archivo);
      throw error;
    }
  }

  async eliminarTarea(idRecurso: number, idDocente: number) {
    const { tarea } = await this.tareaPropia(idRecurso, idDocente);
    const entregas = await this.prisma.entrega_tareas.count({ where: { idRecurso } });
    if (entregas) {
      throw new ConflictException(`No se puede eliminar: ${entregas} ${entregas === 1 ? 'alumno ya la entregó' : 'alumnos ya la entregaron'}.`);
    }
    await this.prisma.recursos.delete({ where: { idRecurso } }); // la rúbrica se borra sola (ON DELETE CASCADE)
    borrarArchivo(CARPETA_TAREAS, tarea.archivo);
    return { mensaje: 'Tarea eliminada.' };
  }

  // Tarea con la lista de alumnos y su entrega (tarea_show de Laravel)
  async detalleTarea(idRecurso: number, idDocente: number) {
    const { tarea, leccion } = await this.tareaPropia(idRecurso, idDocente);
    const [grupo, alumnos, entregas, rubrica] = await Promise.all([
      this.grupos.detalle(leccion.idGrupo!),
      this.alumnosDelModulo(leccion.idGrupo!, leccion.nroModulo),
      this.prisma.entrega_tareas.findMany({ where: { idRecurso } }),
      this.criteriosDe(idRecurso),
    ]);
    const puntos = await this.prisma.entrega_criterios.findMany({
      where: { idEntregaTarea: { in: entregas.map((e) => e.idEntregaTarea) } },
    });

    return {
      tarea: { ...this.tareaPublica(tarea), rubrica },
      leccion: { idLeccion: leccion.idLeccion, nombreLeccion: leccion.nombreLeccion, nroModulo: leccion.nroModulo },
      grupo: { idGrupo: grupo.idGrupo, nombreGrupo: grupo.nombreGrupo, curso: grupo.curso },
      alumnos: alumnos.map((a) => {
        const e = entregas.find((x) => x.idEstudiante === a.estudiante.idEstudiante);
        return {
          estudiante: a.estudiante,
          entrega: e
            ? {
                idEntregaTarea: e.idEntregaTarea,
                fechaEntrega: e.fechaEntrega,
                comentarioEstudiante: e.comentarioEstudiante,
                archivo: e.archivoEntega,
                fechaRevision: e.fechaRevision,
                nota: e.nota === null ? null : Number(e.nota),
                notaBase: e.notaBase === null ? null : Number(e.notaBase),
                comentarioDocente: e.comentarioDocente,
                audioDocente: e.audioDocente,
                tarde: e.tarde,
                devuelta: e.devuelta,
                fechaDevolucion: e.fechaDevolucion,
                criterios: puntos
                  .filter((p) => p.idEntregaTarea === e.idEntregaTarea)
                  .map((p) => ({ idCriterio: p.idCriterio, puntos: Number(p.puntos) })),
              }
            : null,
        };
      }),
    };
  }

  // Calificar una entrega (revisartarea_store / update de Laravel), con rúbrica y comentario de voz opcionales
  async revisar(idEntregaTarea: number, dto: RevisionDto, audio: string | undefined, idDocente: number) {
    try {
      const { entrega, tarea, leccion } = await this.entregaPropia(idEntregaTarea, idDocente);
      const rubrica = await this.criteriosDe(tarea.idRecurso);
      let base: number;
      let puntos: { idCriterio: number; puntos: number }[] = [];
      if (rubrica.length) {
        puntos = this.leerPuntos(dto.criterios, rubrica);
        base = Math.round(puntos.reduce((s, p) => s + p.puntos, 0) * 10) / 10;
      } else {
        if (dto.nota === undefined || dto.nota === null) throw new BadRequestException('Escribe la nota (0 a 20).');
        base = dto.nota;
      }
      const nota = notaFinal(base, entrega.tarde, Number(tarea.descuentoTarde));
      const audioDocente = this.audioNuevo(entrega.audioDocente, audio, dto.quitarAudio === 'true');

      await this.prisma.$transaction(async (tx) => {
        await tx.entrega_tareas.update({
          where: { idEntregaTarea },
          data: {
            nota,
            notaBase: base,
            comentarioDocente: dto.comentarioDocente ?? null,
            audioDocente,
            fechaRevision: ahoraEnLima(),
            devuelta: false,
          },
        });
        await tx.entrega_criterios.deleteMany({ where: { idEntregaTarea } });
        if (puntos.length) await tx.entrega_criterios.createMany({ data: puntos.map((p) => ({ ...p, idEntregaTarea })) });
      });
      if (entrega.audioDocente && entrega.audioDocente !== audioDocente) borrarArchivo(CARPETA_VOZ, entrega.audioDocente);

      // Se avisa al alumno la primera vez, o si la nota cambió
      if (!entrega.fechaRevision || Number(entrega.nota) !== nota) {
        this.avisos.avisar(
          [{ rol: 'ESTUDIANTE', id: entrega.idEstudiante }],
          {
            titulo: `Calificaron tu tarea: ${tarea.titulo}`,
            mensaje: `Tu nota es ${nota} de 20.${entrega.tarde && Number(tarea.descuentoTarde) > 0 ? ` Se descontaron ${Number(tarea.descuentoTarde)} puntos por entregar tarde.` : ''}${audioDocente ? ' Tu docente te dejó un comentario de voz.' : ''}`,
            enlace: `/mis-cursos/${leccion.idGrupo}/tareas/${tarea.idRecurso}`,
          },
          { correo: true },
        );
      }
      return { mensaje: 'Tarea calificada.', nota };
    } catch (error) {
      borrarArchivo(CARPETA_VOZ, audio);
      throw error;
    }
  }

  // Devolver para corregir: el alumno vuelve a enviar sin nota todavía
  async devolver(idEntregaTarea: number, dto: DevolverDto, audio: string | undefined, idDocente: number) {
    try {
      const { entrega, tarea, leccion } = await this.entregaPropia(idEntregaTarea, idDocente);
      const audioDocente = this.audioNuevo(entrega.audioDocente, audio, dto.quitarAudio === 'true');
      if (!dto.comentarioDocente && !audioDocente) {
        throw new BadRequestException('Explica al alumno qué debe corregir: escribe un comentario o graba un audio.');
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.entrega_tareas.update({
          where: { idEntregaTarea },
          data: {
            devuelta: true,
            fechaDevolucion: ahoraEnLima(),
            nota: null,
            notaBase: null,
            fechaRevision: null,
            comentarioDocente: dto.comentarioDocente ?? null,
            audioDocente,
          },
        });
        await tx.entrega_criterios.deleteMany({ where: { idEntregaTarea } });
      });
      if (entrega.audioDocente && entrega.audioDocente !== audioDocente) borrarArchivo(CARPETA_VOZ, entrega.audioDocente);
      this.avisos.avisar(
        [{ rol: 'ESTUDIANTE', id: entrega.idEstudiante }],
        {
          titulo: `Corrige tu tarea: ${tarea.titulo}`,
          mensaje: dto.comentarioDocente ?? 'Tu docente te dejó un comentario de voz con lo que debes corregir.',
          enlace: `/mis-cursos/${leccion.idGrupo}/tareas/${tarea.idRecurso}`,
        },
        { correo: true },
      );
      return { mensaje: 'Tarea devuelta. El alumno ya puede corregirla y enviarla otra vez.' };
    } catch (error) {
      borrarArchivo(CARPETA_VOZ, audio);
      throw error;
    }
  }

  // Quitar la calificación (revisartarea_destroy de Laravel)
  async quitarRevision(idEntregaTarea: number, idDocente: number) {
    const { entrega } = await this.entregaPropia(idEntregaTarea, idDocente);
    await this.prisma.$transaction([
      this.prisma.entrega_criterios.deleteMany({ where: { idEntregaTarea } }),
      this.prisma.entrega_tareas.update({
        where: { idEntregaTarea },
        data: { nota: null, notaBase: null, comentarioDocente: null, fechaRevision: null, audioDocente: null, devuelta: false },
      }),
    ]);
    borrarArchivo(CARPETA_VOZ, entrega.audioDocente);
    return { mensaje: 'Calificación quitada.' };
  }

  // Todas las entregas en un .zip, con un resumen en Excel/CSV
  async zipEntregas(idRecurso: number, idDocente: number) {
    const d = await this.detalleTarea(idRecurso, idDocente);
    const zip = new JSZip();
    const filas = [['N°', 'Alumno', 'Documento', 'Entregó', 'Tarde', 'Estado', 'Nota', 'Archivo'].join(';')];
    let n = 0;
    for (const a of d.alumnos) {
      n++;
      const e = a.entrega;
      const numero = String(n).padStart(2, '0');
      let archivo = '';
      if (e) {
        const origen = join(CARPETA_ENTREGAS, e.archivo);
        if (existsSync(origen)) {
          archivo = `${numero} - ${a.estudiante.nomEst}${extname(e.archivo).toLowerCase()}`.replace(/[\\/:*?"<>|]+/g, '_');
          zip.file(archivo, await readFile(origen), { date: e.fechaEntrega });
        } else {
          archivo = '(archivo no encontrado)';
        }
      }
      const estado = !e ? 'No entregó' : e.devuelta ? 'Devuelta para corregir' : e.fechaRevision ? 'Calificada' : 'Por calificar';
      const fecha = e ? `${e.fechaEntrega.toISOString().slice(0, 10).split('-').reverse().join('/')} ${e.fechaEntrega.toISOString().slice(11, 16)}` : '';
      filas.push(
        [numero, a.estudiante.nomEst, a.estudiante.nroDoc, fecha, e?.tarde ? 'Sí' : '', estado, e?.nota ?? '', archivo]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(';'),
      );
    }
    // Con BOM para que Excel muestre bien las tildes
    zip.file('resumen.csv', '\uFEFF' + filas.join('\r\n'), { date: ahoraEnLima() });
    const contenido = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const nombre = `entregas-${d.tarea.titulo}`.normalize('NFD').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').slice(0, 80);
    return { contenido, nombre: `${nombre}.zip` };
  }

  // ───────────── Ayudantes ─────────────

  async grupoPropio(idGrupo: number, idDocente: number) {
    const grupo = await this.prisma.grupos.findUnique({ where: { idGrupo } });
    if (!grupo) throw new NotFoundException('El grupo no existe.');
    if (grupo.idDocente !== idDocente) throw new ForbiddenException('Este grupo no está a tu cargo.');
    return grupo;
  }

  // Alumnos de un módulo: modulos → matriculas → estudiantes
  async alumnosDelModulo(idGrupo: number, nroModulo: number) {
    const modulos = await this.prisma.modulos.findMany({ where: { idGrupo, nroModulo } });
    const matriculas = await this.prisma.matriculas.findMany({
      where: { idMatricula: { in: modulos.map((m) => m.idMatricula) } },
      select: { idMatricula: true, idEstudiante: true },
    });
    const estudiantes = await this.prisma.estudiantes.findMany({
      where: { idEstudiante: { in: matriculas.map((m) => m.idEstudiante) } },
      select: { idEstudiante: true, nomEst: true, nroDoc: true, fotoEst: true },
    });

    return modulos
      .map((modulo) => {
        const matricula = matriculas.find((m) => m.idMatricula === modulo.idMatricula);
        const estudiante = estudiantes.find((e) => e.idEstudiante === matricula?.idEstudiante);
        return estudiante ? { modulo, estudiante } : null;
      })
      .filter((a): a is NonNullable<typeof a> => a !== null)
      .sort((a, b) => a.estudiante.nomEst.localeCompare(b.estudiante.nomEst));
  }

  private async validarAlumnos(idGrupo: number, nroModulo: number, ids: number[]) {
    const alumnos = await this.alumnosDelModulo(idGrupo, nroModulo);
    const validos = new Set(alumnos.map((a) => a.estudiante.idEstudiante));
    if (ids.some((id) => !validos.has(id))) {
      throw new BadRequestException('Hay alumnos que no pertenecen a este módulo. Recarga la página.');
    }
  }

  // Igual que la regla unique de Laravel: una asistencia por fecha en cada módulo
  private async fechaLibre(idGrupo: number, nroModulo: number, fecha: string, exceptoId?: number) {
    const otra = await this.prisma.asistencias.findFirst({
      where: { idGrupo, nroModulo, fecha: aFecha(fecha), ...(exceptoId ? { NOT: { idAsistencia: exceptoId } } : {}) },
    });
    if (otra) throw new ConflictException('Ya registraste la asistencia de esa fecha. Edítala en lugar de crear otra.');
  }

  private async asistenciaPropia(idAsistencia: number, idDocente: number) {
    const asistencia = await this.prisma.asistencias.findUnique({ where: { idAsistencia } });
    if (!asistencia) throw new NotFoundException('La asistencia no existe.');
    await this.grupoPropio(asistencia.idGrupo, idDocente);
    return asistencia;
  }

  async leccionPropia(idLeccion: number, idDocente: number) {
    const leccion = await this.prisma.lecciones.findUnique({ where: { idLeccion } });
    if (!leccion?.idGrupo) throw new NotFoundException('La lección no existe.');
    await this.grupoPropio(leccion.idGrupo, idDocente);
    return leccion;
  }

  private async tareaPropia(idRecurso: number, idDocente: number) {
    const tarea = await this.prisma.recursos.findUnique({ where: { idRecurso } });
    if (!tarea) throw new NotFoundException('La tarea no existe.');
    const leccion = await this.leccionPropia(tarea.idLeccion, idDocente);
    return { tarea, leccion };
  }

  private async entregaPropia(idEntregaTarea: number, idDocente: number) {
    const entrega = await this.prisma.entrega_tareas.findUnique({ where: { idEntregaTarea } });
    if (!entrega) throw new NotFoundException('La entrega no existe.');
    const { tarea, leccion } = await this.tareaPropia(entrega.idRecurso, idDocente);
    return { entrega, tarea, leccion };
  }

  // Criterios de la rúbrica de una tarea, en orden
  private async criteriosDe(idRecurso: number) {
    const lista = await this.prisma.rubrica_criterios.findMany({ where: { idRecurso }, orderBy: [{ orden: 'asc' }, { idCriterio: 'asc' }] });
    return lista.map((c) => ({ idCriterio: c.idCriterio, nombre: c.nombre, descripcion: c.descripcion, puntaje: Number(c.puntaje) }));
  }

  // Puntos por criterio que mandó el docente: uno por cada criterio, entre 0 y su puntaje
  private leerPuntos(texto: string | undefined, rubrica: { idCriterio: number; nombre: string; puntaje: number }[]) {
    let lista: { idCriterio?: unknown; puntos?: unknown }[];
    try {
      lista = JSON.parse(texto ?? '[]') as typeof lista;
    } catch {
      throw new BadRequestException('Los puntos de la rúbrica no tienen un formato válido.');
    }
    return rubrica.map((c) => {
      const p = Array.isArray(lista) ? lista.find((x) => Number(x?.idCriterio) === c.idCriterio) : undefined;
      const puntos = Number(p?.puntos);
      if (p?.puntos === undefined || p?.puntos === '' || !Number.isFinite(puntos)) throw new BadRequestException(`Pon los puntos de "${c.nombre}".`);
      if (puntos < 0 || puntos > c.puntaje) throw new BadRequestException(`"${c.nombre}" va de 0 a ${c.puntaje} puntos.`);
      if (Math.round(puntos * 10) !== puntos * 10) throw new BadRequestException(`Los puntos de "${c.nombre}" pueden tener un decimal.`);
      return { idCriterio: c.idCriterio, puntos };
    });
  }

  // Comentario de voz: el nuevo reemplaza al anterior; "quitar" lo borra
  private audioNuevo(actual: string | null, nuevo: string | undefined, quitar: boolean) {
    if (nuevo) return nuevo;
    return quitar ? null : actual;
  }

  // Aviso (y correo) a los alumnos del módulo cuando se publica una tarea
  private avisarTareaNueva(t: { idRecurso: number; titulo: string; fechaInicio: Date | null; horaInicio: Date | null; fechaFin: Date | null; horaFin: Date | null }, leccion: { idGrupo: number | null; nroModulo: number }) {
    void (async () => {
      const [alumnos, grupo] = await Promise.all([this.alumnosDelModulo(leccion.idGrupo!, leccion.nroModulo), this.grupos.detalle(leccion.idGrupo!)]);
      const fecha = (f: Date | null, h: Date | null) => `${aTexto(f!).split('-').reverse().join('/')}${h ? `, ${horaTexto(h)}` : ''}`;
      const abre = t.fechaInicio && `${aTexto(t.fechaInicio)}T${horaTexto(t.horaInicio) ?? '00:00'}` > ahoraEnLima().toISOString().slice(0, 16);
      const partes = [
        `${grupo.curso?.nomCur ?? 'Curso'} · Módulo ${leccion.nroModulo}.`,
        abre ? `Disponible desde el ${fecha(t.fechaInicio, t.horaInicio)}.` : '',
        t.fechaFin ? `Entrega hasta el ${fecha(t.fechaFin, t.horaFin)}.` : 'Sin fecha límite.',
      ];
      this.avisos.avisar(
        alumnos.map((a) => ({ rol: 'ESTUDIANTE' as const, id: a.estudiante.idEstudiante })),
        { titulo: `Nueva tarea: ${t.titulo}`, mensaje: partes.filter(Boolean).join(' '), enlace: `/mis-cursos/${leccion.idGrupo}/tareas/${t.idRecurso}` },
        { correo: true },
      );
    })().catch(() => undefined);
  }

  // Mismas reglas que Laravel: fecha y hora límite van juntas, y el fin no puede ser antes del inicio
  private validarFechasTarea(dto: TareaDto) {
    if (Boolean(dto.fechaFin) !== Boolean(dto.horaFin)) {
      throw new BadRequestException('Escribe la fecha y la hora límite juntas, o deja ambas vacías.');
    }
    if (dto.fechaInicio && dto.fechaFin) {
      const inicio = `${dto.fechaInicio}T${dto.horaInicio ?? '00:00'}`;
      const fin = `${dto.fechaFin}T${dto.horaFin}`;
      if (fin <= inicio) throw new BadRequestException('La fecha límite debe ser posterior al inicio.');
    }
  }

  private datosTarea(dto: TareaDto) {
    return {
      titulo: dto.titulo,
      descripcion: dto.descripcion ?? null,
      fechaInicio: dto.fechaInicio ? aFecha(dto.fechaInicio) : null,
      horaInicio: aHora(dto.horaInicio),
      fechaFin: dto.fechaFin ? aFecha(dto.fechaFin) : null,
      horaFin: aHora(dto.horaFin),
      ...(dto.respuesta ? { respuesta: dto.respuesta } : {}),
      // Sin fecha límite no hay entrega tardía
      diasTarde: dto.fechaFin ? (dto.diasTarde ?? 0) : 0,
      descuentoTarde: dto.fechaFin && dto.diasTarde ? (dto.descuentoTarde ?? 0) : 0,
    };
  }

  private tareaPublica(t: {
    idRecurso: number;
    titulo: string;
    descripcion: string | null;
    fechaInicio: Date | null;
    horaInicio: Date | null;
    fechaFin: Date | null;
    horaFin: Date | null;
    archivo: string | null;
    idLeccion: number;
    respuesta: string;
    diasTarde: number;
    descuentoTarde: unknown;
  }) {
    return {
      idRecurso: t.idRecurso,
      idLeccion: t.idLeccion,
      titulo: t.titulo,
      descripcion: t.descripcion,
      fechaInicio: t.fechaInicio ? aTexto(t.fechaInicio) : null,
      horaInicio: horaTexto(t.horaInicio),
      fechaFin: t.fechaFin ? aTexto(t.fechaFin) : null,
      horaFin: horaTexto(t.horaFin),
      archivo: t.archivo,
      respuesta: t.respuesta,
      diasTarde: t.diasTarde,
      descuentoTarde: Number(t.descuentoTarde),
    };
  }
}

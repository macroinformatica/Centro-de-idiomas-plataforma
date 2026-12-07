import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GrupoDto, ListarGruposDto, RangoFechasDto } from './dto/grupo.dto.js';

const POR_PAGINA = 15;

// "2026-10-05" → fecha para columnas DATE
const aFecha = (texto: string) => new Date(`${texto}T00:00:00Z`);
const aTexto = (fecha: Date) => fecha.toISOString().slice(0, 10);

// Primer y último día del mes actual en Lima (como en Laravel)
function mesActualEnLima() {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
  const [anio, mes] = hoy.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const mm = String(mes).padStart(2, '0');
  return { desde: `${anio}-${mm}-01`, hasta: `${anio}-${mm}-${ultimoDia}` };
}

@Injectable()
export class GruposService {
  constructor(private readonly prisma: PrismaService) {}

  async listar({ buscar = '', idDocente, pagina = 1 }: ListarGruposDto) {
    const texto = buscar.trim();
    let idsCurso: number[] | undefined;
    if (texto) {
      const cursos = await this.prisma.cursos.findMany({
        where: { nomCur: { contains: texto } },
        select: { idCurso: true },
      });
      idsCurso = cursos.map((c) => c.idCurso);
    }

    // Busca por nombre del grupo o por nombre del curso
    const where: Prisma.gruposWhereInput = {
      ...(idDocente ? { idDocente } : {}),
      ...(texto
        ? { OR: [{ nombreGrupo: { contains: texto } }, { idCurso: { in: idsCurso } }] }
        : {}),
    };

    const [grupos, total] = await Promise.all([
      this.prisma.grupos.findMany({
        where,
        orderBy: { fechCreacionGru: 'desc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.grupos.count({ where }),
    ]);

    return { datos: await this.completar(grupos), total, pagina, porPagina: POR_PAGINA };
  }

  // Grupo con su curso, docente y módulos (cuántos alumnos hay en cada uno)
  async detalle(idGrupo: number) {
    const grupo = await this.prisma.grupos.findUnique({ where: { idGrupo } });
    if (!grupo) throw new NotFoundException('El grupo no existe.');
    const [completo] = await this.completar([grupo]);

    const porModulo = await this.prisma.modulos.groupBy({
      by: ['nroModulo'],
      where: { idGrupo },
      _count: true,
      orderBy: { nroModulo: 'asc' },
    });

    return {
      ...completo,
      modulos: porModulo.map((m) => ({ nroModulo: m.nroModulo, alumnos: m._count })),
    };
  }

  async crear(dto: GrupoDto) {
    await this.validar(dto);
    const grupo = await this.prisma.grupos.create({
      data: { nombreGrupo: dto.nombreGrupo, idCurso: dto.idCurso, idDocente: dto.idDocente },
    });
    return (await this.completar([grupo]))[0];
  }

  async actualizar(idGrupo: number, dto: GrupoDto) {
    const actual = await this.prisma.grupos.findUnique({ where: { idGrupo } });
    if (!actual) throw new NotFoundException('El grupo no existe.');
    await this.validar(dto, idGrupo);

    // Si ya tiene alumnos, no se puede mover a otro curso
    if (actual.idCurso !== dto.idCurso) {
      const conAlumnos = await this.prisma.modulos.count({ where: { idGrupo } });
      if (conAlumnos > 0) {
        throw new ConflictException(
          'No se puede cambiar el curso: el grupo ya tiene alumnos matriculados.',
        );
      }
    }

    const grupo = await this.prisma.grupos.update({
      where: { idGrupo },
      data: { nombreGrupo: dto.nombreGrupo, idCurso: dto.idCurso, idDocente: dto.idDocente },
    });
    return (await this.completar([grupo]))[0];
  }

  async eliminar(idGrupo: number) {
    const grupo = await this.prisma.grupos.findUnique({ where: { idGrupo } });
    if (!grupo) throw new NotFoundException('El grupo no existe.');
    try {
      await this.prisma.grupos.delete({ where: { idGrupo } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException(
          'No se puede eliminar: el grupo tiene alumnos, asistencias o lecciones.',
        );
      }
      throw error;
    }
    return { mensaje: 'Grupo eliminado.' };
  }

  // Alumnos de un módulo y su asistencia en un rango de fechas
  // (junta detalle_modulo y asistencia_index de Laravel)
  async asistencia(idGrupo: number, nroModulo: number, rango: RangoFechasDto) {
    const grupo = await this.detalle(idGrupo);
    const porDefecto = mesActualEnLima();
    const desde = rango.desde ?? porDefecto.desde;
    const hasta = rango.hasta ?? porDefecto.hasta;
    if (desde > hasta) {
      throw new BadRequestException('La fecha "desde" debe ser anterior a la fecha "hasta".');
    }

    const [fechas, modulos] = await Promise.all([
      this.prisma.asistencias.findMany({
        where: { idGrupo, nroModulo, fecha: { gte: aFecha(desde), lte: aFecha(hasta) } },
        orderBy: { fecha: 'asc' },
        select: { idAsistencia: true, fecha: true, observacion: true },
      }),
      this.prisma.modulos.findMany({
        where: { idGrupo, nroModulo },
        select: { idMatricula: true },
      }),
    ]);

    const matriculas = await this.prisma.matriculas.findMany({
      where: { idMatricula: { in: modulos.map((m) => m.idMatricula) } },
      select: { idEstudiante: true },
    });
    const idsEstudiante = matriculas.map((m) => m.idEstudiante);

    const [estudiantes, marcas] = await Promise.all([
      this.prisma.estudiantes.findMany({
        where: { idEstudiante: { in: idsEstudiante } },
        select: { idEstudiante: true, nomEst: true, nroDoc: true, fotoEst: true },
        orderBy: { nomEst: 'asc' },
      }),
      this.prisma.detalle_asistencias.findMany({
        where: {
          idEstudiante: { in: idsEstudiante },
          idAsistencia: { in: fechas.map((f) => f.idAsistencia) },
        },
        select: { idEstudiante: true, idAsistencia: true, estado: true },
      }),
    ]);

    return {
      grupo: {
        idGrupo: grupo.idGrupo,
        nombreGrupo: grupo.nombreGrupo,
        curso: grupo.curso,
        docente: grupo.docente,
      },
      nroModulo,
      desde,
      hasta,
      fechas: fechas.map((f) => ({ ...f, fecha: aTexto(f.fecha) })),
      estudiantes: estudiantes.map((e) => ({
        ...e,
        // { idAsistencia: "ASISTENCIA" | "TARDANZA" | "FALTA" }
        asistencias: Object.fromEntries(
          marcas
            .filter((m) => m.idEstudiante === e.idEstudiante)
            .map((m) => [m.idAsistencia, m.estado]),
        ),
      })),
    };
  }

  // Agrega nombre del curso, del docente y cantidad de alumnos
  async completar(grupos: Prisma.gruposGetPayload<object>[]) {
    const [cursos, docentes, alumnos] = await Promise.all([
      this.prisma.cursos.findMany({
        where: { idCurso: { in: grupos.map((g) => g.idCurso) } },
        select: { idCurso: true, nomCur: true },
      }),
      this.prisma.docentes.findMany({
        where: { idDocente: { in: grupos.map((g) => g.idDocente) } },
        select: { idDocente: true, nomDoc: true },
      }),
      // alumnos = matrículas distintas que tienen algún módulo en el grupo
      this.prisma.modulos.groupBy({
        by: ['idGrupo', 'idMatricula'],
        where: { idGrupo: { in: grupos.map((g) => g.idGrupo) } },
      }),
    ]);

    return grupos.map((g) => ({
      idGrupo: g.idGrupo,
      nombreGrupo: g.nombreGrupo,
      fechCreacionGru: g.fechCreacionGru,
      curso: cursos.find((c) => c.idCurso === g.idCurso) ?? null,
      docente: docentes.find((d) => d.idDocente === g.idDocente) ?? null,
      alumnos: alumnos.filter((a) => a.idGrupo === g.idGrupo).length,
    }));
  }

  private async validar(dto: GrupoDto, exceptoId?: number) {
    const [curso, docente] = await Promise.all([
      this.prisma.cursos.findUnique({ where: { idCurso: dto.idCurso } }),
      this.prisma.docentes.findUnique({ where: { idDocente: dto.idDocente } }),
    ]);
    if (!curso) throw new BadRequestException('El curso elegido no existe.');
    if (!docente) throw new BadRequestException('El docente elegido no existe.');

    // Igual que la regla unique de Laravel: mismo nombre + curso + docente
    const repetido = await this.prisma.grupos.findFirst({
      where: {
        nombreGrupo: dto.nombreGrupo,
        idCurso: dto.idCurso,
        idDocente: dto.idDocente,
        ...(exceptoId ? { NOT: { idGrupo: exceptoId } } : {}),
      },
    });
    if (repetido) {
      throw new ConflictException('Ya existe un grupo con ese nombre, curso y docente.');
    }
  }
}

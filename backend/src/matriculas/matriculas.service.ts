import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MatriculaDto } from './dto/matricula.dto.js';

// Cada matrícula crea 12 módulos, igual que en Laravel
const MODULOS_POR_MATRICULA = 12;

// Fecha y hora actual de Lima, guardada tal cual en la columna DATETIME
function ahoraEnLima() {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
  return new Date(`${partes.replace(' ', 'T')}Z`);
}

@Injectable()
export class MatriculasService {
  constructor(private readonly prisma: PrismaService) {}

  // Ficha del estudiante: sus datos y sus matrículas con curso, grupo y docente
  async fichaDeEstudiante(idEstudiante: number) {
    const estudiante = await this.prisma.estudiantes.findUnique({
      where: { idEstudiante },
      select: {
        idEstudiante: true,
        tipoDoc: true,
        nroDoc: true,
        nomEst: true,
        telEst: true,
        dirEst: true,
        generoEst: true,
        fotoEst: true,
        f_nacimiento: true,
        email: true,
        fecCre: true,
      },
    });
    if (!estudiante) throw new NotFoundException('El estudiante no existe.');

    const matriculas = await this.prisma.matriculas.findMany({
      where: { idEstudiante },
      orderBy: { fecMat: 'desc' },
    });
    if (matriculas.length === 0) return { estudiante, matriculas: [] };

    const idsMatricula = matriculas.map((m) => m.idMatricula);

    // Traemos todo lo relacionado en pocas consultas
    const [cursos, modulos, usuarios, creditos, comprobantes] = await Promise.all([
      this.prisma.cursos.findMany({
        where: { idCurso: { in: matriculas.map((m) => m.idCurso) } },
        select: { idCurso: true, nomCur: true },
      }),
      this.prisma.modulos.findMany({
        where: { idMatricula: { in: idsMatricula } },
        select: { idMatricula: true, idGrupo: true },
      }),
      this.prisma.users.findMany({
        where: { id: { in: matriculas.map((m) => m.id) } },
        select: { id: true, name: true },
      }),
      this.prisma.creditos.groupBy({
        by: ['idMatricula'],
        where: { idMatricula: { in: idsMatricula } },
        _count: true,
      }),
      this.prisma.comprobantes.groupBy({
        by: ['idMatricula'],
        where: { idMatricula: { in: idsMatricula } },
        _count: true,
      }),
    ]);

    const idsGrupo = [...new Set(modulos.map((m) => m.idGrupo))];
    const grupos = await this.prisma.grupos.findMany({
      where: { idGrupo: { in: idsGrupo } },
      select: { idGrupo: true, nombreGrupo: true, idDocente: true },
    });
    const docentes = await this.prisma.docentes.findMany({
      where: { idDocente: { in: grupos.map((g) => g.idDocente) } },
      select: { idDocente: true, nomDoc: true },
    });
    // Asistencias de este estudiante en esos grupos
    const asistenciasDeGrupos = await this.prisma.asistencias.findMany({
      where: { idGrupo: { in: idsGrupo } },
      select: { idAsistencia: true, idGrupo: true },
    });
    const marcadas = await this.prisma.detalle_asistencias.findMany({
      where: {
        idEstudiante,
        idAsistencia: { in: asistenciasDeGrupos.map((a) => a.idAsistencia) },
      },
      select: { idAsistencia: true },
    });
    const gruposConAsistencia = new Set(
      marcadas.map((d) => asistenciasDeGrupos.find((a) => a.idAsistencia === d.idAsistencia)?.idGrupo),
    );

    return {
      estudiante,
      matriculas: matriculas.map((m) => {
        const gruposDeMatricula = [
          ...new Set(modulos.filter((x) => x.idMatricula === m.idMatricula).map((x) => x.idGrupo)),
        ];
        const tieneCredito = creditos.some((c) => c.idMatricula === m.idMatricula);
        const tieneComprobante = comprobantes.some((c) => c.idMatricula === m.idMatricula);
        const tieneAsistencia = gruposDeMatricula.some((g) => gruposConAsistencia.has(g));

        return {
          idMatricula: m.idMatricula,
          fecMat: m.fecMat,
          curso: cursos.find((c) => c.idCurso === m.idCurso) ?? null,
          registradoPor: usuarios.find((u) => u.id === m.id)?.name ?? null,
          grupos: gruposDeMatricula.map((idGrupo) => {
            const grupo = grupos.find((g) => g.idGrupo === idGrupo);
            return {
              idGrupo,
              nombreGrupo: grupo?.nombreGrupo ?? '',
              docente: docentes.find((d) => d.idDocente === grupo?.idDocente)?.nomDoc ?? null,
            };
          }),
          // Si ya tiene crédito, pagos o asistencias, no se puede eliminar
          motivoNoEliminar: tieneCredito
            ? 'Tiene un crédito registrado.'
            : tieneComprobante
              ? 'Tiene pagos registrados.'
              : tieneAsistencia
                ? 'Tiene asistencias registradas.'
                : null,
        };
      }),
    };
  }

  async crear(dto: MatriculaDto, idUsuario: number) {
    const [estudiante, curso, grupo] = await Promise.all([
      this.prisma.estudiantes.findUnique({ where: { idEstudiante: dto.idEstudiante } }),
      this.prisma.cursos.findUnique({ where: { idCurso: dto.idCurso } }),
      this.prisma.grupos.findUnique({ where: { idGrupo: dto.idGrupo } }),
    ]);
    if (!estudiante) throw new NotFoundException('El estudiante no existe.');
    if (!curso) throw new NotFoundException('El curso no existe.');
    if (!grupo || grupo.idCurso !== dto.idCurso) {
      throw new BadRequestException('Ese grupo no pertenece al curso elegido.');
    }

    // Igual que la regla unique de Laravel: un curso por estudiante
    const yaMatriculado = await this.prisma.matriculas.findFirst({
      where: { idEstudiante: dto.idEstudiante, idCurso: dto.idCurso },
    });
    if (yaMatriculado) {
      throw new ConflictException('El estudiante ya está matriculado en ese curso.');
    }

    // Transacción: si falla algo, no queda nada a medias (como DB::beginTransaction)
    return this.prisma.$transaction(async (tx) => {
      const matricula = await tx.matriculas.create({
        data: {
          idEstudiante: dto.idEstudiante,
          idCurso: dto.idCurso,
          fecMat: ahoraEnLima(),
          id: idUsuario, // quién registró la matrícula
        },
      });

      await tx.modulos.createMany({
        data: Array.from({ length: MODULOS_POR_MATRICULA }, (_, i) => ({
          nroModulo: i + 1,
          idMatricula: matricula.idMatricula,
          idGrupo: dto.idGrupo,
        })),
      });

      return matricula;
    });
  }

  async eliminar(idMatricula: number) {
    const matricula = await this.prisma.matriculas.findUnique({ where: { idMatricula } });
    if (!matricula) throw new NotFoundException('La matrícula no existe.');

    const ficha = await this.fichaDeEstudiante(matricula.idEstudiante);
    const motivo = ficha.matriculas.find((m) => m.idMatricula === idMatricula)?.motivoNoEliminar;
    if (motivo) {
      throw new ConflictException(`No se puede eliminar la matrícula. ${motivo}`);
    }

    await this.prisma.$transaction([
      this.prisma.modulos.deleteMany({ where: { idMatricula } }),
      this.prisma.matriculas.delete({ where: { idMatricula } }),
    ]);
    return { mensaje: 'Matrícula eliminada.' };
  }
}

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { resumenModulo } from '../comun/notas.js';

interface DatosModulo {
  nroModulo: number;
  idGrupo: number;
}

@Injectable()
export class AcademicoService {
  constructor(private readonly prisma: PrismaService) {}

  // Módulos de la matrícula con su grupo, docente y notas
  async ver(idMatricula: number) {
    const matricula = await this.matricula(idMatricula);
    const [estudiante, curso, modulos, grupos] = await Promise.all([
      this.prisma.estudiantes.findUniqueOrThrow({
        where: { idEstudiante: matricula.idEstudiante },
        select: { idEstudiante: true, nomEst: true, nroDoc: true, fotoEst: true },
      }),
      this.prisma.cursos.findUniqueOrThrow({ where: { idCurso: matricula.idCurso }, select: { idCurso: true, nomCur: true } }),
      this.prisma.modulos.findMany({ where: { idMatricula }, orderBy: { nroModulo: 'asc' } }),
      this.prisma.grupos.findMany({ where: { idCurso: matricula.idCurso }, orderBy: { nombreGrupo: 'asc' } }),
    ]);
    const docentes = await this.prisma.docentes.findMany({
      where: { idDocente: { in: grupos.map((g) => g.idDocente) } },
      select: { idDocente: true, nomDoc: true },
    });
    const conDocente = grupos.map((g) => ({
      idGrupo: g.idGrupo,
      nombreGrupo: g.nombreGrupo,
      docente: docentes.find((d) => d.idDocente === g.idDocente)?.nomDoc ?? null,
    }));

    return {
      idMatricula,
      estudiante,
      curso,
      grupos: conDocente,
      modulos: modulos.map((m) => ({
        idModulo: m.idModulo,
        nroModulo: m.nroModulo,
        grupo: conDocente.find((g) => g.idGrupo === m.idGrupo) ?? null,
        ...resumenModulo(m),
      })),
    };
  }

  async agregar(idMatricula: number, dto: DatosModulo) {
    const matricula = await this.matricula(idMatricula);
    await this.validar(matricula.idCurso, idMatricula, dto);
    return this.prisma.modulos.create({ data: { idMatricula, nroModulo: dto.nroModulo, idGrupo: dto.idGrupo } });
  }

  // Cambiar de grupo o de número un módulo (ej. el alumno pasó al turno noche)
  async cambiar(idModulo: number, dto: DatosModulo) {
    const modulo = await this.prisma.modulos.findUnique({ where: { idModulo } });
    if (!modulo) throw new NotFoundException('El módulo no existe.');
    const matricula = await this.matricula(modulo.idMatricula);
    await this.validar(matricula.idCurso, modulo.idMatricula, dto, idModulo);
    return this.prisma.modulos.update({ where: { idModulo }, data: { nroModulo: dto.nroModulo, idGrupo: dto.idGrupo } });
  }

  async eliminar(idModulo: number) {
    const modulo = await this.prisma.modulos.findUnique({ where: { idModulo } });
    if (!modulo) throw new NotFoundException('El módulo no existe.');
    if (resumenModulo(modulo).tieneNotas) {
      throw new ConflictException('No se puede eliminar: el módulo ya tiene notas registradas.');
    }
    await this.prisma.modulos.delete({ where: { idModulo } });
    return { mensaje: `Módulo ${modulo.nroModulo} eliminado.` };
  }

  private async matricula(idMatricula: number) {
    const m = await this.prisma.matriculas.findUnique({ where: { idMatricula } });
    if (!m) throw new NotFoundException('La matrícula no existe.');
    return m;
  }

  private async validar(idCurso: number, idMatricula: number, dto: DatosModulo, exceptoId?: number) {
    const grupo = await this.prisma.grupos.findUnique({ where: { idGrupo: dto.idGrupo } });
    if (!grupo || grupo.idCurso !== idCurso) throw new BadRequestException('El grupo debe ser del mismo curso de la matrícula.');
    const repetido = await this.prisma.modulos.findFirst({
      where: { idMatricula, nroModulo: dto.nroModulo, ...(exceptoId ? { NOT: { idModulo: exceptoId } } : {}) },
    });
    if (repetido) throw new ConflictException(`La matrícula ya tiene el módulo ${dto.nroModulo}.`);
  }
}

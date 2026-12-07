import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CursoDto, ListarCursosDto } from './dto/curso.dto.js';

const POR_PAGINA = 15;

@Injectable()
export class CursosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar({ buscar = '', pagina = 1 }: ListarCursosDto) {
    const where = { nomCur: { contains: buscar.trim() } };

    const [datos, total] = await Promise.all([
      this.prisma.cursos.findMany({
        where,
        orderBy: { nomCur: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.cursos.count({ where }),
    ]);

    return { datos, total, pagina, porPagina: POR_PAGINA };
  }

  // Lista corta para selectores (ej: al matricular)
  opciones() {
    return this.prisma.cursos.findMany({
      select: { idCurso: true, nomCur: true },
      orderBy: { nomCur: 'asc' },
    });
  }

  // Grupos de un curso con su docente (como obtenerGrupo de Laravel)
  async grupos(idCurso: number) {
    await this.buscarPorId(idCurso);
    const grupos = await this.prisma.grupos.findMany({
      where: { idCurso },
      select: { idGrupo: true, nombreGrupo: true, idDocente: true },
      orderBy: { nombreGrupo: 'asc' },
    });
    const docentes = await this.prisma.docentes.findMany({
      where: { idDocente: { in: grupos.map((g) => g.idDocente) } },
      select: { idDocente: true, nomDoc: true },
    });
    return grupos.map((g) => ({
      idGrupo: g.idGrupo,
      nombreGrupo: g.nombreGrupo,
      docente: docentes.find((d) => d.idDocente === g.idDocente)?.nomDoc ?? null,
    }));
  }

  async buscarPorId(idCurso: number) {
    const curso = await this.prisma.cursos.findUnique({ where: { idCurso } });
    if (!curso) throw new NotFoundException('El curso no existe.');
    return curso;
  }

  async crear(dto: CursoDto) {
    const nomCur = dto.nomCur.trim();
    await this.validarNombreUnico(nomCur);
    return this.prisma.cursos.create({ data: { nomCur, estadoCur: '1' } });
  }

  async actualizar(idCurso: number, dto: CursoDto) {
    await this.buscarPorId(idCurso);
    const nomCur = dto.nomCur.trim();
    await this.validarNombreUnico(nomCur, idCurso);
    return this.prisma.cursos.update({ where: { idCurso }, data: { nomCur } });
  }

  async eliminar(idCurso: number) {
    await this.buscarPorId(idCurso);
    try {
      await this.prisma.cursos.delete({ where: { idCurso } });
    } catch (error) {
      // P2003 = el curso está usado en otra tabla (matrículas, grupos, etc.)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'No se puede eliminar: este curso ya tiene matrículas o grupos.',
        );
      }
      throw error;
    }
    return { mensaje: 'Curso eliminado.' };
  }

  // Igual que la regla unique:cursos,nomCur de Laravel
  private async validarNombreUnico(nomCur: string, exceptoId?: number) {
    const existe = await this.prisma.cursos.findFirst({
      where: { nomCur, NOT: exceptoId ? { idCurso: exceptoId } : undefined },
    });
    if (existe) {
      throw new ConflictException('Ya existe un curso con ese nombre.');
    }
  }
}

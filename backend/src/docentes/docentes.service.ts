import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CuentasService } from '../seguridad/cuentas.service.js';
import { DocenteDto, ListarDocentesDto } from './dto/docente.dto.js';

const POR_PAGINA = 20;

// Lo que se devuelve al frontend (nunca la contraseña)
const CAMPOS_PUBLICOS = {
  idDocente: true,
  nroDoc: true,
  nomDoc: true,
  telDoc: true,
  dirDoc: true,
  espDoc: true,
  email: true,
} satisfies Prisma.docentesSelect;

// Genera la contraseña cifrada con el formato $2y$ de Laravel,
// así el docente puede entrar tanto al sistema nuevo como al antiguo.
async function cifrar(texto: string) {
  const hash = await bcrypt.hash(texto, 10);
  return hash.replace(/^\$2[ab]\$/, '$2y$');
}

@Injectable()
export class DocentesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuentas: CuentasService,
  ) {}

  async listar({ buscar = '', pagina = 1 }: ListarDocentesDto) {
    const texto = buscar.trim();
    const where: Prisma.docentesWhereInput = texto
      ? { OR: [{ nomDoc: { contains: texto } }, { nroDoc: { contains: texto } }] }
      : {};

    const [datos, total] = await Promise.all([
      this.prisma.docentes.findMany({
        where,
        select: CAMPOS_PUBLICOS,
        orderBy: { nomDoc: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.docentes.count({ where }),
    ]);

    return { datos, total, pagina, porPagina: POR_PAGINA };
  }

  // Lista corta para selectores (ej: al crear un grupo)
  opciones() {
    return this.prisma.docentes.findMany({
      select: { idDocente: true, nomDoc: true },
      orderBy: { nomDoc: 'asc' },
    });
  }

  async buscarPorId(idDocente: number) {
    const docente = await this.prisma.docentes.findUnique({
      where: { idDocente },
      select: CAMPOS_PUBLICOS,
    });
    if (!docente) throw new NotFoundException('El docente no existe.');
    return docente;
  }

  async crear(dto: DocenteDto) {
    await this.validarUnicos(dto);
    const docente = await this.prisma.docentes.create({
      data: {
        nroDoc: dto.nroDoc,
        nomDoc: dto.nomDoc,
        telDoc: dto.telDoc ?? null,
        dirDoc: dto.dirDoc ?? null,
        espDoc: dto.espDoc ?? null,
        email: dto.email ?? null,
        // Igual que en Laravel: la contraseña inicial es su número de documento
        password: await cifrar(dto.nroDoc),
      },
      select: CAMPOS_PUBLICOS,
    });
    // Al primer ingreso tendrá que cambiarla
    await this.cuentas.marcarCambioObligatorio('DOCENTE', docente.idDocente);
    return docente;
  }

  async actualizar(idDocente: number, dto: DocenteDto) {
    await this.buscarPorId(idDocente);
    await this.validarUnicos(dto, idDocente);
    if (dto.password) await this.cuentas.marcarCambioObligatorio('DOCENTE', idDocente);
    return this.prisma.docentes.update({
      where: { idDocente },
      data: {
        nroDoc: dto.nroDoc,
        nomDoc: dto.nomDoc,
        telDoc: dto.telDoc ?? null,
        dirDoc: dto.dirDoc ?? null,
        espDoc: dto.espDoc ?? null,
        email: dto.email ?? null,
        ...(dto.password ? { password: await cifrar(dto.password) } : {}),
      },
      select: CAMPOS_PUBLICOS,
    });
  }

  async eliminar(idDocente: number) {
    await this.buscarPorId(idDocente);
    try {
      await this.prisma.docentes.delete({ where: { idDocente } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException(
          'No se puede eliminar: este docente tiene grupos asignados.',
        );
      }
      throw error;
    }
    return { mensaje: 'Docente eliminado.' };
  }

  // Igual que las reglas unique de Laravel para nroDoc y email
  private async validarUnicos(dto: DocenteDto, exceptoId?: number) {
    const excepto = exceptoId ? { NOT: { idDocente: exceptoId } } : {};

    const mismoDoc = await this.prisma.docentes.findFirst({
      where: { nroDoc: dto.nroDoc, ...excepto },
    });
    if (mismoDoc) {
      throw new ConflictException('Ya hay un docente con ese número de documento.');
    }

    if (dto.email) {
      const mismoCorreo = await this.prisma.docentes.findFirst({
        where: { email: dto.email, ...excepto },
      });
      if (mismoCorreo) {
        throw new ConflictException('Ese correo ya lo usa otro docente.');
      }
    }
  }
}

import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CuentasService } from '../seguridad/cuentas.service.js';
import { EstudianteDto, ListarEstudiantesDto } from './dto/estudiante.dto.js';
import { borrarFoto } from './fotos.js';

const POR_PAGINA = 30;

// Lo que se devuelve al frontend (nunca la contraseña)
const CAMPOS_PUBLICOS = {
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
} satisfies Prisma.estudiantesSelect;

// Contraseña con formato $2y$ de Laravel (sirve en ambos sistemas)
async function cifrar(texto: string) {
  const hash = await bcrypt.hash(texto, 10);
  return hash.replace(/^\$2[ab]\$/, '$2y$');
}

// "2001-05-14" → fecha para la columna DATE
function aFecha(texto?: string) {
  return texto ? new Date(`${texto.slice(0, 10)}T00:00:00Z`) : null;
}

// Fecha de hoy en Lima (como Carbon::now('America/Lima'))
function hoyEnLima() {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
  return new Date(`${hoy}T00:00:00Z`);
}

@Injectable()
export class EstudiantesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuentas: CuentasService,
  ) {}

  async listar({ buscar = '', pagina = 1 }: ListarEstudiantesDto) {
    const texto = buscar.trim();
    const where: Prisma.estudiantesWhereInput = texto
      ? { OR: [{ nomEst: { contains: texto } }, { nroDoc: { contains: texto } }] }
      : {};

    const [datos, total] = await Promise.all([
      this.prisma.estudiantes.findMany({
        where,
        select: CAMPOS_PUBLICOS,
        orderBy: { nomEst: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.estudiantes.count({ where }),
    ]);

    return { datos, total, pagina, porPagina: POR_PAGINA };
  }

  async buscarPorId(idEstudiante: number) {
    const estudiante = await this.prisma.estudiantes.findUnique({
      where: { idEstudiante },
      select: CAMPOS_PUBLICOS,
    });
    if (!estudiante) throw new NotFoundException('El estudiante no existe.');
    return estudiante;
  }

  async crear(dto: EstudianteDto, foto?: string) {
    try {
      await this.validarUnicos(dto);
      const creado = await this.prisma.estudiantes.create({
        data: {
          ...this.datosComunes(dto),
          fotoEst: foto ?? null,
          fecCre: hoyEnLima(),
          // Igual que en Laravel: la contraseña inicial es su número de documento
          password: await cifrar(dto.nroDoc),
        },
        select: CAMPOS_PUBLICOS,
      });
      await this.cuentas.marcarCambioObligatorio('ESTUDIANTE', creado.idEstudiante);
      return creado;
    } catch (error) {
      borrarFoto(foto); // si falla, no dejamos fotos sueltas
      throw error;
    }
  }

  async actualizar(idEstudiante: number, dto: EstudianteDto, foto?: string) {
    try {
      const anterior = await this.buscarPorId(idEstudiante);
      await this.validarUnicos(dto, idEstudiante);
      const actualizado = await this.prisma.estudiantes.update({
        where: { idEstudiante },
        data: {
          ...this.datosComunes(dto),
          ...(foto ? { fotoEst: foto } : {}),
          ...(dto.password ? { password: await cifrar(dto.password) } : {}),
        },
        select: CAMPOS_PUBLICOS,
      });
      if (dto.password) await this.cuentas.marcarCambioObligatorio('ESTUDIANTE', idEstudiante);
      if (foto) borrarFoto(anterior.fotoEst); // reemplazó la foto
      return actualizado;
    } catch (error) {
      borrarFoto(foto);
      throw error;
    }
  }

  async eliminar(idEstudiante: number) {
    const estudiante = await this.buscarPorId(idEstudiante);
    try {
      await this.prisma.estudiantes.delete({ where: { idEstudiante } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictException(
          'No se puede eliminar: el estudiante tiene matrículas o asistencias registradas.',
        );
      }
      throw error;
    }
    borrarFoto(estudiante.fotoEst);
    return { mensaje: 'Estudiante eliminado.' };
  }

  private datosComunes(dto: EstudianteDto) {
    return {
      tipoDoc: dto.tipoDoc,
      nroDoc: dto.nroDoc,
      nomEst: dto.nomEst,
      generoEst: dto.generoEst,
      f_nacimiento: aFecha(dto.f_nacimiento),
      telEst: dto.telEst ?? null,
      dirEst: dto.dirEst ?? null,
      email: dto.email ?? null,
    };
  }

  private async validarUnicos(dto: EstudianteDto, exceptoId?: number) {
    const excepto = exceptoId ? { NOT: { idEstudiante: exceptoId } } : {};

    const mismoDoc = await this.prisma.estudiantes.findFirst({
      where: { nroDoc: dto.nroDoc, ...excepto },
    });
    if (mismoDoc) {
      throw new ConflictException('Ya hay un estudiante con ese número de documento.');
    }

    if (dto.email) {
      const mismoCorreo = await this.prisma.estudiantes.findFirst({
        where: { email: dto.email, ...excepto },
      });
      if (mismoCorreo) {
        throw new ConflictException('Ese correo ya lo usa otro estudiante.');
      }
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { cifrarClave } from '../comun/clave.js';
import { CuentasService } from '../seguridad/cuentas.service.js';
import { cargoDe } from '../seguridad/permisos.js';
import { eliminarConAviso, ListarDto, POR_PAGINA } from '../comun/paginar.js';
import { SerieDto, UsuarioDto } from './dto/configuracion.dto.js';

const CAMPOS = {
  id: true,
  nroDoc: true,
  name: true,
  telUse: true,
  email: true,
  estUse: true,
  tipUse: true,
  created_at: true,
} as const;

// Fecha y hora actual para created_at / updated_at
const ahora = () => new Date();

@Injectable()
export class UsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuentas: CuentasService,
  ) {}

  async listar({ buscar = '', pagina = 1 }: ListarDto) {
    const texto = buscar.trim();
    const where = texto ? { OR: [{ name: { contains: texto } }, { nroDoc: { contains: texto } }] } : {};
    const [usuarios, total] = await Promise.all([
      this.prisma.users.findMany({
        where,
        select: CAMPOS,
        orderBy: { name: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.users.count({ where }),
    ]);
    const series = await this.prisma.series_doc.findMany({
      where: { users_id: { in: usuarios.map((u) => u.id) } },
      orderBy: [{ idTipoDoc: 'asc' }, { nombre: 'asc' }],
    });
    return {
      datos: usuarios.map((u) => ({
        ...u,
        series: series
          .filter((s) => s.users_id === u.id)
          .map((s) => ({ idSerieDoc: s.idSerieDoc, idTipoDoc: s.idTipoDoc, nombre: s.nombre })),
      })),
      total,
      pagina,
      porPagina: POR_PAGINA,
    };
  }

  async crear(dto: UsuarioDto) {
    if (!dto.password) throw new BadRequestException('Escribe una contraseña de al menos 4 caracteres.');
    await this.validarUnicos(dto);
    const usuario = await this.prisma.users.create({
      data: {
        nroDoc: dto.nroDoc,
        name: dto.name,
        telUse: dto.telUse ?? null,
        email: dto.email,
        tipUse: dto.tipUse ?? 'ADMINISTRADOR',
        estUse: 'ACTIVO',
        password: await cifrarClave(dto.password),
        created_at: ahora(),
        updated_at: ahora(),
      },
      select: CAMPOS,
    });
    await this.cuentas.marcarCambioObligatorio('ADMINISTRADOR', usuario.id);
    return usuario;
  }

  async actualizar(id: number, dto: UsuarioDto, idActual: number) {
    const actual = await this.buscar(id);
    if (dto.tipUse && cargoDe(actual.tipUse) === 'ADMINISTRADOR' && dto.tipUse !== 'ADMINISTRADOR') {
      if (id === idActual) throw new ForbiddenException('No puedes quitarte a ti mismo el cargo de Administrador.');
      await this.quedaOtroAdministrador(id);
    }
    await this.validarUnicos(dto, id);
    if (dto.password) await this.cuentas.marcarCambioObligatorio('ADMINISTRADOR', id);
    return this.prisma.users.update({
      where: { id },
      data: {
        nroDoc: dto.nroDoc,
        name: dto.name,
        telUse: dto.telUse ?? null,
        email: dto.email,
        ...(dto.tipUse ? { tipUse: dto.tipUse } : {}),
        updated_at: ahora(),
        ...(dto.password ? { password: await cifrarClave(dto.password) } : {}),
      },
      select: CAMPOS,
    });
  }

  // Activar / desactivar (show() de Laravel). Una cuenta inactiva no puede iniciar sesión.
  async cambiarEstado(id: number, idActual: number) {
    if (id === idActual) throw new ForbiddenException('No puedes desactivar tu propia cuenta.');
    const usuario = await this.buscar(id);
    const estUse = usuario.estUse === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    if (estUse === 'INACTIVO' && cargoDe(usuario.tipUse) === 'ADMINISTRADOR') await this.quedaOtroAdministrador(id);
    return this.prisma.users.update({ where: { id }, data: { estUse, updated_at: ahora() }, select: CAMPOS });
  }

  async eliminar(id: number, idActual: number) {
    if (id === idActual) throw new ForbiddenException('No puedes eliminar tu propia cuenta.');
    const usuario = await this.buscar(id);
    if (cargoDe(usuario.tipUse) === 'ADMINISTRADOR') await this.quedaOtroAdministrador(id);
    await eliminarConAviso(
      () =>
        this.prisma.$transaction([
          this.prisma.series_doc.deleteMany({ where: { users_id: id } }),
          this.prisma.users.delete({ where: { id } }),
        ]),
      'No se puede eliminar: este usuario registró matrículas u observaciones. Desactívalo en su lugar.',
    );
    return { mensaje: 'Usuario eliminado.' };
  }

  // ───── Series de comprobantes (createserie / deleteserie de Laravel) ─────
  async agregarSerie(id: number, dto: SerieDto) {
    await this.buscar(id);
    // SUNAT: facturas empiezan con F, boletas con B, notas de crédito con F o B
    const letra = dto.nombre.charAt(0);
    if (dto.idTipoDoc === '01' && letra !== 'F') throw new BadRequestException('Las series de factura empiezan con F, por ejemplo F001.');
    if (dto.idTipoDoc === '03' && letra !== 'B') throw new BadRequestException('Las series de boleta empiezan con B, por ejemplo B001.');
    if (dto.idTipoDoc === '07' && !['F', 'B'].includes(letra)) {
      throw new BadRequestException('Las series de nota de crédito empiezan con F o B, por ejemplo FN01 o BN01.');
    }
    const repetida = await this.prisma.series_doc.findFirst({
      where: { users_id: id, idTipoDoc: dto.idTipoDoc, nombre: dto.nombre },
    });
    if (repetida) throw new ConflictException('Este usuario ya tiene esa serie.');
    return this.prisma.series_doc.create({ data: { users_id: id, idTipoDoc: dto.idTipoDoc, nombre: dto.nombre } });
  }

  async quitarSerie(idSerieDoc: number) {
    const serie = await this.prisma.series_doc.findUnique({ where: { idSerieDoc } });
    if (!serie) throw new NotFoundException('La serie no existe.');
    // Los comprobantes guardan el texto de la serie, así que quitarla no borra comprobantes
    await this.prisma.series_doc.delete({ where: { idSerieDoc } });
    return { mensaje: 'Serie quitada.' };
  }

  // Siempre debe quedar al menos un Administrador activo
  private async quedaOtroAdministrador(sinContar: number) {
    const otros = await this.prisma.users.findMany({ where: { estUse: 'ACTIVO', NOT: { id: sinContar } }, select: { tipUse: true } });
    if (!otros.some((u) => cargoDe(u.tipUse) === 'ADMINISTRADOR')) {
      throw new ConflictException('Debe quedar al menos un Administrador activo.');
    }
  }

  private async buscar(id: number) {
    const usuario = await this.prisma.users.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('El usuario no existe.');
    return usuario;
  }

  private async validarUnicos(dto: UsuarioDto, exceptoId?: number) {
    const excepto = exceptoId ? { NOT: { id: exceptoId } } : {};
    if (await this.prisma.users.findFirst({ where: { nroDoc: dto.nroDoc, ...excepto } })) {
      throw new ConflictException('Ya hay un usuario con ese número de documento.');
    }
    if (await this.prisma.users.findFirst({ where: { email: dto.email, ...excepto } })) {
      throw new ConflictException('Ese correo ya lo usa otro usuario.');
    }
  }
}

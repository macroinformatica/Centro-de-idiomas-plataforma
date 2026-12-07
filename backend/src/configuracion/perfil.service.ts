import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { CuentasService, validarClaveNueva } from '../seguridad/cuentas.service.js';
import { cifrarClave, verificarClave } from '../comun/clave.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { CambiarClaveDto, PerfilDto } from './dto/configuracion.dto.js';

// Mi perfil para los tres roles (PerfilController y PerfilDocenteController de Laravel).
// Devuelve siempre la misma forma, sin importar de qué tabla viene.
@Injectable()
export class PerfilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuentas: CuentasService,
    private readonly jwt: JwtService,
  ) {}

  async obtener(u: UsuarioSesion) {
    if (u.rol === 'ADMINISTRADOR') {
      const a = await this.prisma.users.findUnique({ where: { id: u.id } });
      if (!a) throw new NotFoundException('Tu cuenta ya no existe.');
      return { rol: u.rol, nroDoc: a.nroDoc, nombre: a.name, telefono: a.telUse, email: a.email, direccion: null, especialidad: null };
    }
    if (u.rol === 'DOCENTE') {
      const d = await this.prisma.docentes.findUnique({ where: { idDocente: u.id } });
      if (!d) throw new NotFoundException('Tu cuenta ya no existe.');
      return { rol: u.rol, nroDoc: d.nroDoc, nombre: d.nomDoc, telefono: d.telDoc, email: d.email, direccion: d.dirDoc, especialidad: d.espDoc };
    }
    const e = await this.prisma.estudiantes.findUnique({ where: { idEstudiante: u.id } });
    if (!e) throw new NotFoundException('Tu cuenta ya no existe.');
    return { rol: u.rol, nroDoc: e.nroDoc, nombre: e.nomEst, telefono: e.telEst, email: e.email, direccion: e.dirEst, especialidad: null };
  }

  async actualizar(u: UsuarioSesion, dto: PerfilDto) {
    // Solo incluye en el UPDATE los campos que llegaron
    const si = <T>(valor: T | undefined, campo: string) => (valor === undefined ? {} : { [campo]: valor });

    if (u.rol === 'ADMINISTRADOR') {
      if (dto.nombre === null) throw new BadRequestException('Tu nombre no puede quedar vacío.');
      if (dto.email === null) throw new BadRequestException('Tu correo no puede quedar vacío.');
      if (dto.email) {
        const otro = await this.prisma.users.findFirst({ where: { email: dto.email, NOT: { id: u.id } } });
        if (otro) throw new ConflictException('Ese correo ya lo usa otro usuario.');
      }
      await this.prisma.users.update({
        where: { id: u.id },
        data: { ...si(dto.nombre, 'name'), ...si(dto.telefono, 'telUse'), ...si(dto.email, 'email'), updated_at: new Date() },
      });
    } else if (u.rol === 'DOCENTE') {
      if (dto.email) {
        const otro = await this.prisma.docentes.findFirst({ where: { email: dto.email, NOT: { idDocente: u.id } } });
        if (otro) throw new ConflictException('Ese correo ya lo usa otro docente.');
      }
      await this.prisma.docentes.update({
        where: { idDocente: u.id },
        data: {
          ...si(dto.telefono, 'telDoc'),
          ...si(dto.email, 'email'),
          ...si(dto.direccion, 'dirDoc'),
          ...si(dto.especialidad, 'espDoc'),
        },
      });
    } else {
      if (dto.email) {
        const otro = await this.prisma.estudiantes.findFirst({ where: { email: dto.email, NOT: { idEstudiante: u.id } } });
        if (otro) throw new ConflictException('Ese correo ya lo usa otro estudiante.');
      }
      await this.prisma.estudiantes.update({
        where: { idEstudiante: u.id },
        data: { ...si(dto.telefono, 'telEst'), ...si(dto.email, 'email'), ...si(dto.direccion, 'dirEst') },
      });
    }
    return this.obtener(u);
  }

  // Cambiar contraseña: pide la actual (Laravel no la pedía)
  async cambiarClave(u: UsuarioSesion, dto: CambiarClaveDto) {
    const hash =
      u.rol === 'ADMINISTRADOR'
        ? (await this.prisma.users.findUnique({ where: { id: u.id } }))?.password
        : u.rol === 'DOCENTE'
          ? (await this.prisma.docentes.findUnique({ where: { idDocente: u.id } }))?.password
          : (await this.prisma.estudiantes.findUnique({ where: { idEstudiante: u.id } }))?.password;
    if (!hash || !(await verificarClave(dto.actual, hash))) {
      throw new BadRequestException('La contraseña actual no es correcta.');
    }

    validarClaveNueva(dto.nueva, u.nroDoc);
    if (dto.nueva === dto.actual) throw new BadRequestException('La nueva contraseña debe ser distinta de la actual.');

    const password = await cifrarClave(dto.nueva);
    if (u.rol === 'ADMINISTRADOR') await this.prisma.users.update({ where: { id: u.id }, data: { password, updated_at: new Date() } });
    else if (u.rol === 'DOCENTE') await this.prisma.docentes.update({ where: { idDocente: u.id }, data: { password } });
    else await this.prisma.estudiantes.update({ where: { idEstudiante: u.id }, data: { password } });
    await this.cuentas.claveCambiada(u.rol, u.id);
    // Nueva sesión sin la marca de "debe cambiar su contraseña"
    const sesion = { id: u.id, nombre: u.nombre, nroDoc: u.nroDoc, rol: u.rol, ...(u.cargo ? { cargo: u.cargo } : {}) };
    return { mensaje: 'Contraseña actualizada.', token: await this.jwt.signAsync(sesion), usuario: sesion };
  }
}

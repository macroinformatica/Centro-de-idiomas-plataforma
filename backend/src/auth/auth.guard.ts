import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { cargoDe, puede } from '../seguridad/permisos.js';
import { PUBLICO_KEY, ROLES_KEY, SIN_CAMBIO_KEY, Rol, UsuarioSesion } from './roles.js';

// Se ejecuta antes de cada ruta. Es el equivalente al middleware('auth') de Laravel.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  // Estado y cargo del personal, consultado en vivo (con 30 s de memoria) para que
  // desactivar a alguien o cambiarle el cargo tenga efecto sin esperar a que venza su sesión
  private readonly cache = new Map<number, { estUse: string | null; tipUse: string; hasta: number }>();

  private async personal(id: number) {
    const guardado = this.cache.get(id);
    if (guardado && guardado.hasta > Date.now()) return guardado;
    const u = await this.prisma.users.findUnique({ where: { id }, select: { estUse: true, tipUse: true } });
    if (!u) return null;
    const datos = { ...u, hasta: Date.now() + 30_000 };
    this.cache.set(id, datos);
    return datos;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const objetivos = [context.getHandler(), context.getClass()];

    const esPublica = this.reflector.getAllAndOverride<boolean>(PUBLICO_KEY, objetivos);
    if (esPublica) return true;

    const request = context.switchToHttp().getRequest();
    const [tipo, token] = (request.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Inicia sesión para continuar.');
    }

    try {
      request.usuario = await this.jwt.verifyAsync<UsuarioSesion>(token);
    } catch {
      throw new UnauthorizedException('Tu sesión expiró. Vuelve a iniciar sesión.');
    }

    // Con contraseña provisional solo puede cambiarla (y consultar quién es)
    if (request.usuario.cambiarClave && !this.reflector.getAllAndOverride<boolean>(SIN_CAMBIO_KEY, objetivos)) {
      throw new ForbiddenException('Primero crea tu nueva contraseña.');
    }

    const rolesPermitidos = this.reflector.getAllAndOverride<Rol[]>(ROLES_KEY, objetivos);
    if (rolesPermitidos && !rolesPermitidos.includes(request.usuario.rol)) {
      throw new ForbiddenException('No tienes permiso para esta sección.');
    }

    // Personal administrativo: cuenta activa y permisos según su cargo
    if (request.usuario.rol === 'ADMINISTRADOR') {
      const p = await this.personal(request.usuario.id);
      if (!p || p.estUse !== 'ACTIVO') throw new UnauthorizedException('Tu cuenta fue desactivada. Comunícate con el administrador.');
      const cargo = cargoDe(p.tipUse);
      request.usuario.cargo = cargo;
      const accion = `${request.method} ${String(request.route?.path ?? request.path).replace(/^\/api/, '')}`;
      if (!request.usuario.cambiarClave && !puede(cargo, accion)) {
        throw new ForbiddenException('Tu cargo no tiene permiso para esta acción.');
      }
    }

    return true;
  }
}

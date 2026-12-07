import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Cargo } from '../seguridad/permisos.js';

export type Rol = 'ADMINISTRADOR' | 'DOCENTE' | 'ESTUDIANTE';

export interface UsuarioSesion {
  id: number;
  nombre: string;
  nroDoc: string;
  rol: Rol;
  cambiarClave?: boolean; // true = solo puede cambiar su contraseña hasta hacerlo
  cargo?: Cargo; // solo personal administrativo: Administrador, Secretaría o Caja
}

// @PermitirSinCambiarClave() → ruta que se puede usar aunque deba cambiar su contraseña
export const SIN_CAMBIO_KEY = 'sinCambioClave';
export const PermitirSinCambiarClave = () => SetMetadata(SIN_CAMBIO_KEY, true);

// @Roles('ADMINISTRADOR')  → solo ese rol puede entrar a la ruta
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);

// @Publico()  → la ruta no pide iniciar sesión (ej: el login)
export const PUBLICO_KEY = 'publico';
export const Publico = () => SetMetadata(PUBLICO_KEY, true);

// @UsuarioActual()  → te da el usuario que inició sesión (como auth()->user())
export const UsuarioActual = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UsuarioSesion =>
    ctx.switchToHttp().getRequest().usuario,
);

import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ahoraEnLima } from '../comun/fechas.js';
import type { Rol } from '../auth/roles.js';

export const MAX_INTENTOS = 5;
export const MINUTOS_BLOQUEO = 15;

// Reglas para una contraseña que elige la propia persona
export function validarClaveNueva(clave: string, nroDoc: string) {
  if (clave.length < 8) throw new BadRequestException('La contraseña debe tener al menos 8 caracteres.');
  if (!/[a-zA-ZñÑ]/.test(clave) || !/\d/.test(clave)) {
    throw new BadRequestException('La contraseña debe tener letras y números.');
  }
  if (clave.includes(nroDoc)) throw new BadRequestException('La contraseña no puede contener tu número de documento.');
}

// Estado de seguridad de cada cuenta (tabla cuentas_seguridad)
@Injectable()
export class CuentasService {
  constructor(private readonly prisma: PrismaService) {}

  private clave(rol: Rol, idUsuario: number) {
    return { rol_idUsuario: { rol, idUsuario } };
  }

  obtener(rol: Rol, idUsuario: number) {
    return this.prisma.cuentas_seguridad.findUnique({ where: this.clave(rol, idUsuario) });
  }

  // Minutos que faltan para que se desbloquee (0 = no está bloqueada)
  async minutosBloqueo(rol: Rol, idUsuario: number) {
    const c = await this.obtener(rol, idUsuario);
    if (!c?.bloqueadoHasta) return 0;
    const ms = c.bloqueadoHasta.getTime() - ahoraEnLima().getTime();
    return ms > 0 ? Math.ceil(ms / 60_000) : 0;
  }

  // Suma un intento fallido; al llegar al máximo, bloquea la cuenta unos minutos
  async registrarFallo(rol: Rol, idUsuario: number) {
    const c = await this.obtener(rol, idUsuario);
    const intentos = (c?.bloqueadoHasta && c.bloqueadoHasta <= ahoraEnLima() ? 0 : (c?.intentosFallidos ?? 0)) + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await this.prisma.cuentas_seguridad.upsert({
      where: this.clave(rol, idUsuario),
      create: {
        rol,
        idUsuario,
        intentosFallidos: bloquear ? 0 : intentos,
        bloqueadoHasta: bloquear ? new Date(ahoraEnLima().getTime() + MINUTOS_BLOQUEO * 60_000) : null,
      },
      update: {
        intentosFallidos: bloquear ? 0 : intentos,
        ...(bloquear ? { bloqueadoHasta: new Date(ahoraEnLima().getTime() + MINUTOS_BLOQUEO * 60_000) } : {}),
      },
    });
    return bloquear;
  }

  // Ingreso correcto: limpia los intentos y devuelve si debe cambiar su contraseña
  async registrarIngreso(rol: Rol, idUsuario: number) {
    const c = await this.prisma.cuentas_seguridad.upsert({
      where: this.clave(rol, idUsuario),
      create: { rol, idUsuario, ultimoIngreso: ahoraEnLima() },
      update: { intentosFallidos: 0, bloqueadoHasta: null, ultimoIngreso: ahoraEnLima() },
    });
    return c.debeCambiarClave;
  }

  // El administrador le puso una contraseña: al entrar tendrá que cambiarla
  async marcarCambioObligatorio(rol: Rol, idUsuario: number) {
    await this.prisma.cuentas_seguridad.upsert({
      where: this.clave(rol, idUsuario),
      create: { rol, idUsuario, debeCambiarClave: true },
      update: { debeCambiarClave: true },
    });
  }

  // La persona eligió su contraseña: se quita la obligación y el bloqueo
  async claveCambiada(rol: Rol, idUsuario: number) {
    await this.prisma.cuentas_seguridad.upsert({
      where: this.clave(rol, idUsuario),
      create: { rol, idUsuario, claveCambiada: ahoraEnLima() },
      update: { debeCambiarClave: false, intentosFallidos: 0, bloqueadoHasta: null, claveCambiada: ahoraEnLima() },
    });
  }
}

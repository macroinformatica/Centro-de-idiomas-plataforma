import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ahoraEnLima } from '../comun/fechas.js';
import { cifrarClave } from '../comun/clave.js';
import type { Rol } from '../auth/roles.js';
import { CorreoService } from './correo.service.js';
import { CuentasService, validarClaveNueva } from './cuentas.service.js';

const MINUTOS_CORREO = 30; // enlace pedido por correo
const HORAS_SECRETARIA = 24; // enlace que genera secretaría para mandarlo por WhatsApp

const hashDe = (token: string) => createHash('sha256').update(token).digest('hex');
const appUrl = () => (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const primerNombre = (n: string) => {
  const p = n.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return p.charAt(0).toUpperCase() + p.slice(1);
};

// Enlaces para crear una nueva contraseña
@Injectable()
export class RecuperarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cuentas: CuentasService,
    private readonly correo: CorreoService,
  ) {}

  private async cuenta(rol: Rol, id: number) {
    if (rol === 'ADMINISTRADOR') {
      const u = await this.prisma.users.findUnique({ where: { id } });
      return u ? { nombre: u.name, nroDoc: u.nroDoc, email: u.email || null, telefono: u.telUse } : null;
    }
    if (rol === 'DOCENTE') {
      const d = await this.prisma.docentes.findUnique({ where: { idDocente: id } });
      return d ? { nombre: d.nomDoc, nroDoc: d.nroDoc, email: d.email, telefono: d.telDoc } : null;
    }
    const e = await this.prisma.estudiantes.findUnique({ where: { idEstudiante: id } });
    return e ? { nombre: e.nomEst, nroDoc: e.nroDoc, email: e.email, telefono: e.telEst } : null;
  }

  // Crea el enlace (y anula los anteriores de esa cuenta)
  async crearEnlace(rol: Rol, idUsuario: number, creadoPor: number | null) {
    const cuenta = await this.cuenta(rol, idUsuario);
    if (!cuenta) throw new NotFoundException('La cuenta no existe.');
    const ahora = ahoraEnLima();
    const vigencia = creadoPor ? HORAS_SECRETARIA * 60 : MINUTOS_CORREO;
    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.recuperar_claves.updateMany({ where: { rol, idUsuario, usado: null }, data: { usado: ahora } }),
      this.prisma.recuperar_claves.create({
        data: {
          rol,
          idUsuario,
          tokenHash: hashDe(token),
          creado: ahora,
          expira: new Date(ahora.getTime() + vigencia * 60_000),
          creadoPor,
        },
      }),
    ]);
    return {
      url: `${appUrl()}/restablecer/${token}`,
      vence: creadoPor ? `${HORAS_SECRETARIA} horas` : `${MINUTOS_CORREO} minutos`,
      nombre: cuenta.nombre,
      telefono: cuenta.telefono,
    };
  }

  // "Olvidé mi contraseña": si la cuenta tiene correo, se lo enviamos.
  // La respuesta es la misma exista o no el documento, para no revelar quién tiene cuenta.
  async pedirPorCorreo(nroDoc: string) {
    if (!this.correo.configurado) return { correo: false };
    const [admins, docentes, estudiantes, ajustes] = await Promise.all([
      this.prisma.users.findMany({ where: { nroDoc, estUse: 'ACTIVO' }, select: { id: true } }),
      this.prisma.docentes.findMany({ where: { nroDoc }, select: { idDocente: true } }),
      this.prisma.estudiantes.findMany({ where: { nroDoc }, select: { idEstudiante: true } }),
      this.prisma.ajustes.findFirst(),
    ]);
    const cuentas: [Rol, number][] = [
      ...admins.map((a) => ['ADMINISTRADOR', a.id] as [Rol, number]),
      ...docentes.map((d) => ['DOCENTE', d.idDocente] as [Rol, number]),
      ...estudiantes.map((e) => ['ESTUDIANTE', e.idEstudiante] as [Rol, number]),
    ];
    const empresa = ajustes?.nombre ?? 'Centro de Idiomas';
    for (const [rol, id] of cuentas) {
      const datos = await this.cuenta(rol, id);
      if (!datos?.email) continue;
      const { url } = await this.crearEnlace(rol, id, null);
      const nombre = primerNombre(datos.nombre);
      await this.correo.enviar(
        datos.email,
        `${empresa}: crea tu nueva contraseña`,
        `<p>Hola ${nombre},</p><p>Recibimos un pedido para cambiar tu contraseña. Para crear una nueva, abre este enlace (vence en ${MINUTOS_CORREO} minutos):</p><p><a href="${url}">Crear nueva contraseña</a></p><p>Si no lo pediste, ignora este correo: tu contraseña actual sigue funcionando.</p><p>${empresa}</p>`,
        `Hola ${nombre}, para crear tu nueva contraseña abre este enlace (vence en ${MINUTOS_CORREO} minutos): ${url}\n\nSi no lo pediste, ignora este correo.\n\n${empresa}`,
      );
    }
    return { correo: true };
  }

  private async vigente(token: string) {
    const fila = await this.prisma.recuperar_claves.findUnique({ where: { tokenHash: hashDe(token) } });
    if (!fila || fila.usado || fila.expira < ahoraEnLima()) return null;
    return fila;
  }

  async validar(token: string) {
    const fila = await this.vigente(token);
    if (!fila) return { valido: false as const };
    const cuenta = await this.cuenta(fila.rol as Rol, fila.idUsuario);
    return cuenta ? { valido: true as const, nombre: primerNombre(cuenta.nombre) } : { valido: false as const };
  }

  async restablecer(token: string, nueva: string) {
    const fila = await this.vigente(token);
    if (!fila) throw new BadRequestException('El enlace ya no es válido. Pide uno nuevo.');
    const rol = fila.rol as Rol;
    const cuenta = await this.cuenta(rol, fila.idUsuario);
    if (!cuenta) throw new BadRequestException('El enlace ya no es válido. Pide uno nuevo.');
    validarClaveNueva(nueva, cuenta.nroDoc);

    const password = await cifrarClave(nueva);
    await this.prisma.$transaction([
      rol === 'ADMINISTRADOR'
        ? this.prisma.users.update({ where: { id: fila.idUsuario }, data: { password, updated_at: new Date() } })
        : rol === 'DOCENTE'
          ? this.prisma.docentes.update({ where: { idDocente: fila.idUsuario }, data: { password } })
          : this.prisma.estudiantes.update({ where: { idEstudiante: fila.idUsuario }, data: { password } }),
      this.prisma.recuperar_claves.updateMany({ where: { rol, idUsuario: fila.idUsuario, usado: null }, data: { usado: ahoraEnLima() } }),
    ]);
    await this.cuentas.claveCambiada(rol, fila.idUsuario);
    return { mensaje: 'Listo. Ya puedes ingresar con tu nueva contraseña.' };
  }
}

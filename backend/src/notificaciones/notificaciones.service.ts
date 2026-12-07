import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ahoraEnLima } from '../comun/fechas.js';
import { CorreoService } from '../seguridad/correo.service.js';

export type RolAviso = 'ESTUDIANTE' | 'DOCENTE';
export interface Destinatario {
  rol: RolAviso;
  id: number;
}
export interface Aviso {
  titulo: string;
  mensaje?: string;
  enlace?: string; // ruta dentro del sistema, ej. /mis-cursos/12/tareas/5
}

const appUrl = () => (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const DIAS_GUARDADOS = 90;

// Avisos de la campana (tarea nueva, tarea calificada, tarea devuelta, entrega recibida…).
// Si el correo está configurado, al alumno también le llega por correo (se apaga con CORREO_AVISOS=no).
@Injectable()
export class NotificacionesService {
  private readonly log = new Logger('Avisos');

  constructor(
    private readonly prisma: PrismaService,
    private readonly correo: CorreoService,
  ) {}

  get correoActivo() {
    return this.correo.configurado && (process.env.CORREO_AVISOS ?? 'si').toLowerCase() !== 'no';
  }

  // No hace esperar a quien hizo la acción: si algo falla, solo se anota en la consola
  avisar(destinatarios: Destinatario[], aviso: Aviso, { correo = false } = {}) {
    if (!destinatarios.length) return;
    void this.guardar(destinatarios, aviso, correo).catch((e: Error) => this.log.error(`No se pudo avisar: ${e.message}`));
  }

  private async guardar(destinatarios: Destinatario[], aviso: Aviso, correo: boolean) {
    const fecha = ahoraEnLima();
    await this.prisma.notificaciones.createMany({
      data: destinatarios.map((d) => ({
        rol: d.rol,
        idUsuario: d.id,
        titulo: aviso.titulo.slice(0, 150),
        mensaje: aviso.mensaje?.slice(0, 300) ?? null,
        enlace: aviso.enlace?.slice(0, 191) ?? null,
        fecha,
      })),
    });
    if (correo && this.correoActivo) await this.enviarCorreos(destinatarios, aviso);
  }

  private async enviarCorreos(destinatarios: Destinatario[], aviso: Aviso) {
    const idsEst = destinatarios.filter((d) => d.rol === 'ESTUDIANTE').map((d) => d.id);
    const idsDoc = destinatarios.filter((d) => d.rol === 'DOCENTE').map((d) => d.id);
    const [estudiantes, docentes, ajustes] = await Promise.all([
      idsEst.length ? this.prisma.estudiantes.findMany({ where: { idEstudiante: { in: idsEst } }, select: { nomEst: true, email: true } }) : [],
      idsDoc.length ? this.prisma.docentes.findMany({ where: { idDocente: { in: idsDoc } }, select: { nomDoc: true, email: true } }) : [],
      this.prisma.ajustes.findFirst(),
    ]);
    const empresa = ajustes?.nombre ?? 'Centro de Idiomas';
    const url = aviso.enlace ? `${appUrl()}${aviso.enlace}` : appUrl();
    const personas = [
      ...estudiantes.map((e) => ({ nombre: e.nomEst, email: e.email })),
      ...docentes.map((d) => ({ nombre: d.nomDoc, email: d.email })),
    ].filter((p): p is { nombre: string; email: string } => Boolean(p.email && p.email.includes('@')));

    // Uno por uno, para no exponer los correos de los demás
    for (const p of personas) {
      const html =
        `<p>Hola ${escapar(p.nombre)},</p>` +
        `<p><b>${escapar(aviso.titulo)}</b></p>` +
        (aviso.mensaje ? `<p>${escapar(aviso.mensaje)}</p>` : '') +
        `<p><a href="${url}">Ver en el sistema</a></p><p style="color:#667">${escapar(empresa)}</p>`;
      const texto = `Hola ${p.nombre},\n\n${aviso.titulo}\n${aviso.mensaje ?? ''}\n\nVer en el sistema: ${url}\n\n${empresa}`;
      await this.correo.enviar(p.email, `${aviso.titulo} · ${empresa}`, html, texto);
    }
  }

  async listar(rol: string, idUsuario: number) {
    const limite = new Date(ahoraEnLima().getTime() - DIAS_GUARDADOS * 86_400_000);
    // Limpieza: los avisos muy antiguos ya no se guardan
    void this.prisma.notificaciones.deleteMany({ where: { fecha: { lt: limite } } }).catch(() => undefined);
    const [avisos, noLeidas] = await Promise.all([
      this.prisma.notificaciones.findMany({ where: { rol, idUsuario }, orderBy: { idNotificacion: 'desc' }, take: 30 }),
      this.prisma.notificaciones.count({ where: { rol, idUsuario, leida: false } }),
    ]);
    return {
      noLeidas,
      avisos: avisos.map((a) => ({
        idNotificacion: a.idNotificacion,
        titulo: a.titulo,
        mensaje: a.mensaje,
        enlace: a.enlace,
        leida: a.leida,
        fecha: a.fecha.toISOString().slice(0, 19),
      })),
    };
  }

  async leer(idNotificacion: number, rol: string, idUsuario: number) {
    const a = await this.prisma.notificaciones.findUnique({ where: { idNotificacion } });
    if (!a || a.rol !== rol || a.idUsuario !== idUsuario) throw new NotFoundException('El aviso no existe.');
    await this.prisma.notificaciones.update({ where: { idNotificacion }, data: { leida: true } });
    return { ok: true };
  }

  async leerTodas(rol: string, idUsuario: number) {
    await this.prisma.notificaciones.updateMany({ where: { rol, idUsuario, leida: false }, data: { leida: true } });
    return { ok: true };
  }
}

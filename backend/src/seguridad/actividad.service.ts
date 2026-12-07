import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { aFecha, ahoraEnLima } from '../comun/fechas.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { ACCIONES, CAMPOS_DETALLE } from './acciones.js';

const POR_PAGINA = 30;

interface Peticion {
  params?: Record<string, string>;
  body?: Record<string, unknown>;
  ip?: string;
  usuario?: UsuarioSesion;
}

// Historial de acciones (tabla actividad)
@Injectable()
export class ActividadService {
  private readonly log = new Logger('Actividad');

  constructor(private readonly prisma: PrismaService) {}

  // "id: 70 · motivo: Pago duplicado"
  private detalle(p: Peticion, extra?: string, respuesta?: unknown) {
    const partes: string[] = [];
    for (const [k, v] of Object.entries(p.params ?? {})) partes.push(`${k === 'id' ? 'id' : k}: ${v}`);
    // Lo que envió el formulario y, si falta, lo que devolvió el sistema (ej. el nombre del usuario desactivado)
    const devuelto = respuesta && typeof respuesta === 'object' ? (respuesta as Record<string, unknown>) : {};
    for (const campo of CAMPOS_DETALLE) {
      const v = p.body?.[campo] ?? devuelto[campo];
      if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') partes.push(`${campo}: ${String(v).slice(0, 80)}`);
    }
    if (extra) partes.push(extra);
    return partes.join(' · ').slice(0, 500) || null;
  }

  // Guarda sin hacer esperar a la persona; si falla, solo se anota en la consola
  registrar(p: Peticion, clave: string, quien: UsuarioSesion | null, extra?: string, respuesta?: unknown) {
    const ruta = clave.split(' ')[1];
    let accion = ACCIONES[clave] ?? `Acción en ${ruta}`;
    const estado = (respuesta as { estUse?: string } | undefined)?.estUse;
    if (clave === 'PATCH /usuarios/:id/estado' && estado) accion = estado === 'ACTIVO' ? 'Activó un usuario' : 'Desactivó un usuario';
    this.prisma.actividad
      .create({
        data: {
          fecha: ahoraEnLima(),
          rol: quien?.rol ?? 'PÚBLICO',
          idUsuario: quien?.id ?? null,
          nombre: quien?.nombre ?? 'Sin sesión',
          accion: accion.slice(0, 120),
          detalle: this.detalle(p, extra, respuesta),
          ruta: clave.slice(0, 191),
          ip: p.ip?.slice(0, 45) ?? null,
        },
      })
      .catch((e: Error) => this.log.error(`No se pudo guardar la actividad: ${e.message}`));
  }

  // Intento de ingreso fallido: se anota el documento que se intentó
  registrarIngresoFallido(p: Peticion, motivo: string) {
    const nroDoc = String(p.body?.nroDoc ?? '').slice(0, 15);
    this.prisma.actividad
      .create({
        data: {
          fecha: ahoraEnLima(),
          rol: 'PÚBLICO',
          idUsuario: null,
          nombre: `Documento ${nroDoc || '—'}`,
          accion: motivo,
          detalle: null,
          ruta: 'POST /auth/login',
          ip: p.ip?.slice(0, 45) ?? null,
        },
      })
      .catch((e: Error) => this.log.error(`No se pudo guardar la actividad: ${e.message}`));
  }

  async listar(f: { buscar?: string; rol?: string; desde?: string; hasta?: string; pagina?: number }) {
    const pagina = Math.max(1, f.pagina ?? 1);
    const texto = f.buscar?.trim();
    const where = {
      ...(f.rol ? { rol: f.rol } : {}),
      ...(f.desde || f.hasta
        ? {
            fecha: {
              ...(f.desde ? { gte: aFecha(f.desde) } : {}),
              ...(f.hasta ? { lt: new Date(aFecha(f.hasta).getTime() + 86_400_000) } : {}),
            },
          }
        : {}),
      ...(texto
        ? { OR: [{ nombre: { contains: texto } }, { accion: { contains: texto } }, { detalle: { contains: texto } }] }
        : {}),
    };
    const [datos, total] = await Promise.all([
      this.prisma.actividad.findMany({ where, orderBy: { idActividad: 'desc' }, skip: (pagina - 1) * POR_PAGINA, take: POR_PAGINA }),
      this.prisma.actividad.count({ where }),
    ]);
    return {
      datos: datos.map((a) => ({ ...a, fecha: a.fecha.toISOString().slice(0, 19) })),
      total,
      pagina,
      porPagina: POR_PAGINA,
    };
  }
}

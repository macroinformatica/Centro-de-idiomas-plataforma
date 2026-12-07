import { BadRequestException } from '@nestjs/common';
import { aTexto } from '../comun/fechas.js';

// Reglas de las tareas que usan el docente, el alumno y el panel

export const horaTexto = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(11, 16) : null);

interface Plazo {
  fechaInicio: Date | null;
  horaInicio: Date | null;
  fechaFin: Date | null;
  horaFin: Date | null;
  diasTarde: number;
}

// "2026-10-25T23:59:59" (hora de Lima) o null si no tiene fecha límite
export function finTexto(r: Plazo) {
  return r.fechaFin ? `${aTexto(r.fechaFin)}T${horaTexto(r.horaFin) ?? '23:59'}:59` : null;
}

// Hasta cuándo se aceptan entregas tardías (null si no se aceptan)
export function finTardeTexto(r: Plazo) {
  const fin = finTexto(r);
  if (!fin || r.diasTarde <= 0) return null;
  return new Date(new Date(`${fin}Z`).getTime() + r.diasTarde * 86_400_000).toISOString().slice(0, 19);
}

// PRONTO → todavía no abre · ABIERTA → en plazo · TARDE → fuera de plazo pero se acepta · CERRADA
export function ventanaTarea(r: Plazo, ahora: string): 'PRONTO' | 'ABIERTA' | 'TARDE' | 'CERRADA' {
  const inicio = r.fechaInicio ? `${aTexto(r.fechaInicio)}T${horaTexto(r.horaInicio) ?? '00:00'}:00` : null;
  const fin = finTexto(r);
  if (inicio && ahora < inicio) return 'PRONTO';
  if (!fin || ahora <= fin) return 'ABIERTA';
  const finTarde = finTardeTexto(r);
  return finTarde && ahora <= finTarde ? 'TARDE' : 'CERRADA';
}

// Nota final: si entregó tarde se descuentan los puntos que fijó el docente (nunca baja de 0)
export const notaFinal = (base: number, tarde: boolean, descuento: number) =>
  Math.round(Math.max(0, tarde ? base - descuento : base) * 10) / 10;

export interface CriterioNuevo {
  nombre: string;
  descripcion: string | null;
  puntaje: number;
}

// La rúbrica llega como texto JSON: [{"nombre":"Pronunciación","puntaje":5}, …]. Vacía = sin rúbrica.
export function leerRubrica(texto: string | undefined): CriterioNuevo[] | undefined {
  if (texto === undefined) return undefined;
  let lista: unknown;
  try {
    lista = JSON.parse(texto || '[]');
  } catch {
    throw new BadRequestException('La rúbrica no tiene un formato válido.');
  }
  if (!Array.isArray(lista)) throw new BadRequestException('La rúbrica no tiene un formato válido.');
  if (lista.length === 0) return [];
  if (lista.length < 2 || lista.length > 10) throw new BadRequestException('La rúbrica debe tener entre 2 y 10 criterios.');
  const criterios = lista.map((c: { nombre?: unknown; descripcion?: unknown; puntaje?: unknown }, i) => {
    const nombre = String(c?.nombre ?? '').trim();
    const descripcion = String(c?.descripcion ?? '').trim();
    const puntaje = Number(c?.puntaje);
    if (!nombre) throw new BadRequestException(`Escribe el nombre del criterio ${i + 1}.`);
    if (nombre.length > 80) throw new BadRequestException(`El nombre del criterio ${i + 1} es muy largo (máximo 80 letras).`);
    if (descripcion.length > 250) throw new BadRequestException(`La descripción del criterio ${i + 1} es muy larga.`);
    if (!Number.isFinite(puntaje) || puntaje <= 0 || Math.round(puntaje * 2) !== puntaje * 2) {
      throw new BadRequestException(`El puntaje de "${nombre}" debe ser mayor que 0 (puede tener .5).`);
    }
    return { nombre, descripcion: descripcion || null, puntaje };
  });
  const total = criterios.reduce((s, c) => s + c.puntaje, 0);
  if (Math.abs(total - 20) > 0.001) throw new BadRequestException(`Los puntajes de la rúbrica deben sumar 20 (ahora suman ${total}).`);
  return criterios;
}

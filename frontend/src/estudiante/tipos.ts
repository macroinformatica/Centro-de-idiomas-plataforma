// Tipos y ayudas de las pantallas del estudiante
import type { Subnotas } from '../academico/notas'
import { fechaHora } from '../academico/tareas'

export interface GrupoResumen {
  idGrupo: number
  nombreGrupo: string
  curso: { idCurso: number; nomCur: string } | null
  docente: Docente | null
}

export interface Docente {
  idDocente: number
  nomDoc: string
  email: string | null
  telDoc: string | null
}

export interface MiGrupo extends GrupoResumen {
  modulos: { nroModulo: number; final: number; final2: number | null; tieneNotas: boolean }[]
}

export interface MisNotas {
  nota1: Subnotas | null
  nota2: Subnotas | null
  nota3: Subnotas | null
  promedio1: number
  promedio2: number
  promedio3: number
  examen: number | null
  recuperacion: number | null
  final: number
  final2: number | null
  tieneNotas: boolean
}

export interface MiModulo {
  grupo: GrupoResumen
  nroModulo: number
  otrosModulos: number[]
  notas: MisNotas
  asistencia: {
    resumen: { clases: number; asistencias: number; tardanzas: number; faltas: number; justificadas: number }
    registros: { fecha: string; tema: string | null; estado: string | null; observacion: string | null }[]
  }
}

export type Ventana = 'PRONTO' | 'ABIERTA' | 'TARDE' | 'CERRADA' // TARDE = fuera de plazo pero aún se acepta

export interface MiEntrega {
  fechaEntrega: string
  comentario: string | null
  archivo: string
  fechaRevision: string | null
  nota: number | null
  comentarioDocente: string | null
  notaBase: number | null // antes del descuento por tardanza
  tarde: boolean
  devuelta: boolean // el docente pidió corregirla
  fechaDevolucion: string | null
  audioDocente: string | null // comentario de voz del docente
}

export interface MiTarea {
  idRecurso: number
  titulo: string
  descripcion: string | null
  fechaInicio: string | null
  horaInicio: string | null
  fechaFin: string | null
  horaFin: string | null
  archivo: string | null
  respuesta: 'ARCHIVO' | 'AUDIO'
  ventana: Ventana
  diasTarde: number
  descuentoTarde: number
  finTarde: string | null // "2026-10-24T23:59:59"
  entrega: MiEntrega | null
}

// "2026-10-21T19:02:43" (hora de Lima) → "21/10/2026, 19:02"
export const momento = (iso: string) => `${iso.slice(0, 10).split('-').reverse().join('/')}, ${iso.slice(11, 16)}`

// Cómo va la tarea para mí
export function estadoTarea(t: MiTarea): { texto: string; clase: string } {
  if (t.entrega?.fechaRevision) return { texto: `Nota ${t.entrega.nota}`, clase: 'bg-menta text-verde-oscuro' }
  if (t.entrega?.devuelta) return { texto: 'Por corregir', clase: 'bg-orange-100 text-orange-800' }
  if (t.entrega) return { texto: t.entrega.tarde ? 'Entregada tarde' : 'Entregada', clase: 'bg-sky-100 text-sky-800' }
  if (t.ventana === 'PRONTO') return { texto: 'Aún no abre', clase: 'bg-niebla text-pino-suave' }
  if (t.ventana === 'TARDE') return { texto: 'Fuera de plazo', clase: 'bg-orange-100 text-orange-800' }
  if (t.ventana === 'CERRADA') return { texto: 'No entregada', clase: 'bg-error/10 text-error' }
  return { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-800' }
}

export function plazo(t: MiTarea) {
  if (t.ventana === 'PRONTO') return `Se abre el ${fechaHora(t.fechaInicio, t.horaInicio ?? '00:00')}`
  if (!t.fechaFin) return 'Sin fecha límite'
  if (t.ventana === 'TARDE' && t.finTarde) {
    return `Cerró el ${fechaHora(t.fechaFin, t.horaFin)} · aún se acepta hasta el ${fechaHora(t.finTarde.slice(0, 10), t.finTarde.slice(11, 16))}`
  }
  return `${t.ventana === 'CERRADA' ? 'Cerró el' : 'Entrega hasta el'} ${fechaHora(t.fechaFin, t.horaFin)}`
}

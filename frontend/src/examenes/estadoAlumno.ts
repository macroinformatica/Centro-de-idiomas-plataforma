// Cómo va el alumno en un examen (lo que manda el backend en /estudiante/...)
import { puntos } from './tipos'
import type { Ajustes, IntentoResumen } from './tipos'

export interface ExamenAlumno extends Ajustes {
  volverAtras: boolean
  preguntas: number
  puntajeTotal: number
  intentosUsados: number
  mejorNota: number | null
  enCurso: number | null
  puedeEmpezar: boolean
  motivo: string | null
  misIntentos: IntentoResumen[]
}

export function estadoExamen(e: ExamenAlumno): { texto: string; clase: string } {
  if (e.enCurso) return { texto: 'En curso', clase: 'bg-amber-100 text-amber-800' }
  if (e.mejorNota !== null) return { texto: `${puntos(e.mejorNota)} / ${e.puntajeTotal}`, clase: 'bg-menta text-verde-oscuro' }
  if (e.puedeEmpezar) return { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-800' }
  if (e.ventana === 'PRONTO' || !e.preguntas) return { texto: 'Aún no abre', clase: 'bg-niebla text-pino-suave' }
  return { texto: 'No lo diste', clase: 'bg-error/10 text-error' }
}

// Tipos y ayudas de los exámenes (cuestionarios), para docente y estudiante
import { fechaHora } from '../academico/tareas'

export const TIPOS_EXAMEN = ['EXAMEN FINAL', 'EXAMEN RECUPERACION', 'PRÁCTICA'] as const
export const TIPOS_PREGUNTA = ['ÚNICA RESPUESTA', 'OPCION MÚLTIPLE', 'VERDADERO O FALSO'] as const
export type TipoPregunta = (typeof TIPOS_PREGUNTA)[number]

export const NOMBRE_TIPO: Record<string, string> = {
  'EXAMEN FINAL': 'Examen final',
  'EXAMEN RECUPERACION': 'Recuperación',
  PRÁCTICA: 'Práctica',
}

export const NOMBRE_PREGUNTA: Record<string, string> = {
  'ÚNICA RESPUESTA': 'Una respuesta',
  'OPCION MÚLTIPLE': 'Varias respuestas',
  'VERDADERO O FALSO': 'Verdadero o falso',
}

export type Ventana = 'PRONTO' | 'ABIERTA' | 'CERRADA'

export interface Ajustes {
  idCuestionario: number
  titulo: string
  descripcion: string | null
  tipo: string
  restringirFecha: boolean
  fechaInicio: string | null
  horaInicio: string | null
  fechaFin: string | null
  horaFin: string | null
  minutos: number
  intentos: number
  porPagina: number
  ventana: Ventana
}

export interface AjustesDocente extends Ajustes {
  idLeccion: number
  revisarPreguntas: boolean
  verResultados: boolean
  aleatorio: boolean
}

export interface Opcion {
  idRespuesta: number
  texto: string
  correcta?: boolean
}

export interface Pregunta {
  idPregunta: number
  enunciado: string
  tipo: string
  puntaje: number
  opciones: Opcion[]
  marcadas?: number[]
  bien?: boolean
}

export interface IntentoResumen {
  idEstCuestionario: number
  inicio: string
  entrega: string | null
  enCurso: boolean
  nota: number | null
  comentario: string | null
}

export function disponibilidad(a: Ajustes) {
  if (!a.restringirFecha) return 'Disponible en cualquier momento'
  const desde = fechaHora(a.fechaInicio, a.horaInicio)
  const hasta = fechaHora(a.fechaFin, a.horaFin)
  if (a.ventana === 'PRONTO') return `Se abre el ${desde}`
  if (a.ventana === 'CERRADA') return `Cerró el ${hasta}`
  return `Disponible hasta el ${hasta}`
}

// 15 → "15", 12.5 → "12.5"
export const puntos = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''))

// segundos → "04:09" o "1:04:09"
export function reloj(segundos: number) {
  const s = Math.max(0, Math.floor(segundos))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${String(m).padStart(2, '0')}:${r}`
}

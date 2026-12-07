// Estados de asistencia (los mismos de Laravel) y cómo se muestran

export const ESTADOS_ASISTENCIA = ['ASISTENCIA', 'TARDANZA', 'FALTA', 'JUSTIFICACIÓN'] as const
export type EstadoAsistencia = (typeof ESTADOS_ASISTENCIA)[number]

export const ESTILO_ESTADO: Record<string, { letra: string; clase: string; texto: string }> = {
  ASISTENCIA: { letra: 'A', clase: 'bg-menta text-verde-oscuro', texto: 'Asistió' },
  TARDANZA: { letra: 'T', clase: 'bg-amber-100 text-amber-800', texto: 'Tardanza' },
  FALTA: { letra: 'F', clase: 'bg-error/10 text-error', texto: 'Falta' },
  'JUSTIFICACIÓN': { letra: 'J', clase: 'bg-sky-100 text-sky-800', texto: 'Justificada' },
}

export interface DatosAsistencia {
  grupo: {
    idGrupo: number
    nombreGrupo: string
    curso: { nomCur: string } | null
    docente: { nomDoc: string } | null
  }
  nroModulo: number
  desde: string
  hasta: string
  fechas: { idAsistencia: number; fecha: string; observacion: string | null }[]
  estudiantes: {
    idEstudiante: number
    nomEst: string
    nroDoc: string
    fotoEst: string | null
    asistencias: Record<string, string>
  }[]
}

export const diaMes = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`
export const fechaCompleta = (f: string) => f.split('-').reverse().join('/')

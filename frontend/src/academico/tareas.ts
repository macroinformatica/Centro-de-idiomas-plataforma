// Tipos y formatos de lecciones y tareas

export interface Tarea {
  idRecurso: number
  idLeccion: number
  titulo: string
  descripcion: string | null
  fechaInicio: string | null
  horaInicio: string | null
  fechaFin: string | null
  horaFin: string | null
  archivo: string | null
  respuesta: 'ARCHIVO' | 'AUDIO' // AUDIO = tarea oral: el alumno graba su voz
  diasTarde: number // 0 = no se aceptan entregas después de la fecha límite
  descuentoTarde: number // puntos que se restan si entrega tarde
  rubrica?: Criterio[]
}

// Criterio de una rúbrica (los puntajes suman 20)
export interface Criterio {
  idCriterio: number
  nombre: string
  descripcion: string | null
  puntaje: number
}

// "Hasta 3 días después, −2 puntos"
export const textoTardia = (t: { diasTarde: number; descuentoTarde: number }) =>
  t.diasTarde > 0
    ? `Acepta entregas hasta ${t.diasTarde} ${t.diasTarde === 1 ? 'día' : 'días'} después${t.descuentoTarde > 0 ? `, con −${t.descuentoTarde} ${t.descuentoTarde === 1 ? 'punto' : 'puntos'}` : ', sin descuento'}`
    : null

// "2026-10-25" + "23:59" → "25/10/2026, 23:59"
export const fechaHora = (fecha: string | null, hora: string | null) =>
  fecha ? `${fecha.split('-').reverse().join('/')}${hora ? `, ${hora}` : ''}` : null

// Nombre visible del archivo, sin el número que se le agrega al subirlo ("1697037542_guia.pdf" → "guia.pdf")
export const nombreVisible = (archivo: string) => archivo.replace(/^\d+_(\d+_)?/, '')

// Audios que el navegador puede reproducir (grabaciones del celular y formatos comunes)
export const FORMATOS_AUDIO = ['.mp3', '.m4a', '.mp4', '.aac', '.ogg', '.oga', '.opus', '.wav', '.webm']
export const esAudio = (nombre: string) => FORMATOS_AUDIO.includes(nombre.slice(nombre.lastIndexOf('.')).toLowerCase())

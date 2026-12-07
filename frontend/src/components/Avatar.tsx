import { useState } from 'react'

interface Props {
  nombre: string
  foto?: string | null // nombre del archivo en backend/uploads/estudiantes
  vistaPrevia?: string | null // foto recién elegida (aún no subida)
  tamano?: 'chico' | 'grande'
}

// Muestra la foto del estudiante o, si no tiene, sus iniciales
export default function Avatar({ nombre, foto, vistaPrevia, tamano = 'chico' }: Props) {
  const [fallo, setFallo] = useState<string | null>(null)
  const src = vistaPrevia ?? (foto ? `/api/archivos/estudiantes/${encodeURIComponent(foto)}` : null)
  const clases = tamano === 'grande' ? 'size-20 text-2xl' : 'size-10 text-sm'

  if (src && fallo !== src) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFallo(src)}
        className={`${clases} shrink-0 rounded-full bg-menta object-cover`}
      />
    )
  }

  const iniciales = nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  return (
    <span
      aria-hidden="true"
      className={`${clases} grid shrink-0 place-items-center rounded-full bg-menta font-extrabold text-verde-oscuro`}
    >
      {iniciales || '?'}
    </span>
  )
}

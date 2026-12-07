import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import VistaAsistencia from '../academico/VistaAsistencia'
import type { DatosAsistencia } from '../academico/asistencia'

// Administrador: alumnos de un módulo y su asistencia (detalle_modulo + asistencia de Laravel)
export default function ModuloGrupo() {
  const { id, nro } = useParams()
  const [grupo, setGrupo] = useState<DatosAsistencia['grupo'] | null>(null)
  const alCargar = useCallback((d: DatosAsistencia) => setGrupo(d.grupo), [])

  return (
    <div>
      <Link to={`/grupos/${id}`} className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> {grupo?.nombreGrupo ?? 'Grupo'}
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Módulo {nro}</h1>
      {grupo && (
        <p className="mt-1 text-pino-suave">
          {grupo.curso?.nomCur}, grupo {grupo.nombreGrupo}, con {grupo.docente?.nomDoc}.
        </p>
      )}
      <div className="mt-6">
        <VistaAsistencia
          endpoint={`/grupos/${id}/modulos/${nro}`}
          endpointExcel={`/grupos/${id}/modulos/${nro}/excel`}
          enlazarAlumnos
          onCargado={alCargar}
        />
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, LoaderCircle, Search } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { Aviso } from '../../components/ui'

interface Grupo {
  idGrupo: number
  nombreGrupo: string
  curso: { idCurso: number; nomCur: string } | null
  alumnos: number
}

// Docente → Mis grupos (index de GrupoDocenteController)
export default function MisGrupos() {
  const [grupos, setGrupos] = useState<Grupo[] | null>(null)
  const [buscar, setBuscar] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    const t = setTimeout(() => {
      api
        .get<Grupo[]>('/docente/grupos', { params: { buscar } })
        .then(({ data }) => activo && setGrupos(data))
        .catch((err) => activo && setError(mensajeDeError(err)))
    }, 300)
    return () => {
      activo = false
      clearTimeout(t)
    }
  }, [buscar])

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Mis grupos</h1>
      <p className="mt-1 text-pino-suave">Los grupos a tu cargo. Entra a uno para tomar asistencia, poner notas y dejar tareas.</p>

      <div className="relative mt-6 max-w-sm">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-pino-suave" />
        <input
          type="search"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar por grupo o curso"
          aria-label="Buscar grupos"
          className="w-full rounded-lg border border-borde bg-white py-2 pr-3 pl-10 text-[15px] focus:border-verde focus:outline-none"
        />
      </div>

      {error && (
        <div className="mt-5">
          <Aviso texto={error} />
        </div>
      )}

      {!grupos ? (
        !error && (
          <div className="grid place-items-center py-20 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : grupos.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          {buscar ? 'Ningún grupo coincide con la búsqueda.' : 'Aún no tienes grupos asignados. El administrador los crea en Grupos.'}
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {grupos.map((g) => (
            <li key={g.idGrupo}>
              <Link to={`/mis-grupos/${g.idGrupo}`} className="flex items-center gap-4 px-5 py-4 hover:bg-niebla/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">{g.nombreGrupo}</p>
                  <p className="truncate text-sm text-pino-suave">{g.curso?.nomCur}</p>
                </div>
                <span className="text-sm text-pino-suave tabular-nums">
                  {g.alumnos} {g.alumnos === 1 ? 'alumno' : 'alumnos'}
                </span>
                <ChevronRight size={18} className="text-pino-suave" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

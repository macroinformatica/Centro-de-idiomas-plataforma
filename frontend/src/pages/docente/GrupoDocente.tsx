import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronLeft, LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { Aviso } from '../../components/ui'

interface Detalle {
  idGrupo: number
  nombreGrupo: string
  curso: { nomCur: string } | null
  alumnos: number
  modulos: { nroModulo: number; alumnos: number }[]
}

// Docente → un grupo y sus módulos (show de GrupoDocenteController)
export default function GrupoDocente() {
  const { id } = useParams()
  const [grupo, setGrupo] = useState<Detalle | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/docente/grupos/${id}`)
      .then(({ data }) => activo && setGrupo(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [id])

  return (
    <div>
      <Link to="/mis-grupos" className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> Mis grupos
      </Link>
      {error ? (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      ) : !grupo ? (
        <div className="grid place-items-center py-24 text-verde">
          <LoaderCircle className="animate-spin" size={30} />
        </div>
      ) : (
        <>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{grupo.nombreGrupo}</h1>
          <p className="mt-1 text-pino-suave">
            {grupo.curso?.nomCur}. {grupo.alumnos} {grupo.alumnos === 1 ? 'alumno' : 'alumnos'}.
          </p>
          <h2 className="mt-10 text-xl font-extrabold tracking-tight">Módulos</h2>
          <p className="mt-0.5 text-pino-suave">Elige el módulo que estás dictando.</p>
          {grupo.modulos.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
              Este grupo aún no tiene alumnos matriculados.
            </p>
          ) : (
            <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {grupo.modulos.map((m) => (
                <li key={m.nroModulo}>
                  <Link
                    to={`/mis-grupos/${grupo.idGrupo}/modulos/${m.nroModulo}`}
                    className="flex h-full flex-col rounded-xl border border-borde bg-white p-4 hover:border-verde hover:bg-menta/40"
                  >
                    <span className="text-sm font-semibold text-pino-suave">Módulo</span>
                    <span className="text-3xl leading-tight font-extrabold tabular-nums">{m.nroModulo}</span>
                    <span className="mt-2 text-sm text-pino-suave">
                      {m.alumnos} {m.alumnos === 1 ? 'alumno' : 'alumnos'}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  )
}

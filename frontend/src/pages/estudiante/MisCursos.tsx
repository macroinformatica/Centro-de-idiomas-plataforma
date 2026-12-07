import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LoaderCircle, UserRound } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { Aviso } from '../../components/ui'
import type { MiGrupo } from '../../estudiante/tipos'

// Estudiante → Mis cursos (index de GrupoEstudianteController).
// Cada grupo muestra sus módulos con la nota final; al tocar uno se abre su detalle.
export default function MisCursos() {
  const [grupos, setGrupos] = useState<MiGrupo[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<MiGrupo[]>('/estudiante/grupos')
      .then(({ data }) => activo && setGrupos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [])

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Mis cursos</h1>
      <p className="mt-1 text-pino-suave">Elige un módulo para ver tus notas, tu asistencia y tus tareas.</p>

      {error && (
        <div className="mt-6">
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
        <p className="mt-6 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          Todavía no estás en ningún grupo. Cuando secretaría te asigne uno, aparecerá aquí.
        </p>
      ) : (
        <div className="mt-6 space-y-5">
          {grupos.map((g) => (
            <section key={g.idGrupo} className="rounded-xl border border-borde bg-white p-5">
              <h2 className="text-xl font-extrabold tracking-tight">{g.curso?.nomCur ?? 'Curso'}</h2>
              <p className="mt-0.5 text-pino-suave">Grupo {g.nombreGrupo}</p>
              {g.docente && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-pino-suave">
                  <UserRound size={15} className="shrink-0" /> {g.docente.nomDoc}
                </p>
              )}

              <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {g.modulos.map((m) => (
                  <li key={m.nroModulo}>
                    <Link
                      to={`/mis-cursos/${g.idGrupo}/modulos/${m.nroModulo}`}
                      className="flex flex-col rounded-lg border border-borde px-3 py-2.5 hover:border-verde hover:bg-menta/50"
                    >
                      <span className="text-sm font-semibold text-pino-suave">Módulo {m.nroModulo}</span>
                      <span
                        className={`text-xl font-extrabold tabular-nums ${m.tieneNotas ? '' : 'text-pino-suave/40'}`}
                        aria-label={m.tieneNotas ? `Nota final ${m.final2 ?? m.final}` : 'Sin notas'}
                      >
                        {m.tieneNotas ? (m.final2 ?? m.final) : '—'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

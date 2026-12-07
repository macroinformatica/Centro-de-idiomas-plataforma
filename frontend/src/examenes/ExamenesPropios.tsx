import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso } from '../components/ui'
import { estadoExamen } from './estadoAlumno'
import type { ExamenAlumno } from './estadoAlumno'
import { NOMBRE_TIPO, disponibilidad } from './tipos'

interface Datos {
  lecciones: { idLeccion: number; nombreLeccion: string; cuestionarios: ExamenAlumno[] }[]
}

// Estudiante → pestaña Exámenes del módulo (index de RecursoCuestionarioEController)
export default function ExamenesPropios({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Datos>(`/estudiante/grupos/${idGrupo}/modulos/${nroModulo}/examenes`)
      .then(({ data }) => activo && setDatos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idGrupo, nroModulo])

  if (!datos) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-20 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  if (datos.lecciones.every((l) => l.cuestionarios.length === 0)) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
        No hay exámenes en este módulo por ahora.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {datos.lecciones
        .filter((l) => l.cuestionarios.length > 0)
        .map((l) => (
          <section key={l.idLeccion} className="overflow-hidden rounded-xl border border-borde bg-white">
            <h3 className="border-b border-borde bg-niebla/60 px-4 py-3 font-extrabold">{l.nombreLeccion}</h3>
            <ul className="divide-y divide-borde">
              {l.cuestionarios.map((c) => {
                const estado = estadoExamen(c)
                return (
                  <li key={c.idCuestionario}>
                    <Link to={`/mis-cursos/${idGrupo}/examenes/${c.idCuestionario}`} className="flex items-center gap-3 px-4 py-3 hover:bg-niebla/60">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold break-words">{c.titulo}</p>
                        <p className="text-sm text-pino-suave">
                          {NOMBRE_TIPO[c.tipo] ?? c.tipo} · {c.minutos} min · {disponibilidad(c)}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold whitespace-nowrap tabular-nums ${estado.clase}`}>
                        {estado.texto}
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-pino-suave" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
    </div>
  )
}

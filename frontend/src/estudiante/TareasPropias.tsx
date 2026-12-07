import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight, LoaderCircle, Mic, Paperclip } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso } from '../components/ui'
import { estadoTarea, plazo } from './tipos'
import type { MiTarea } from './tipos'

interface Datos {
  ahora: string
  lecciones: { idLeccion: number; nombreLeccion: string; tareas: MiTarea[] }[]
}

// Lecciones del módulo y mis tareas (index de RecursoEstudianteController)
export default function TareasPropias({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Datos>(`/estudiante/grupos/${idGrupo}/modulos/${nroModulo}/tareas`)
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

  const tareas = datos.lecciones.flatMap((l) => l.tareas)
  const pendientes = tareas.filter((t) => !t.entrega && t.ventana === 'ABIERTA').length

  if (datos.lecciones.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
        Tu docente todavía no publicó lecciones en este módulo.
      </p>
    )
  }

  return (
    <div>
      <p className="text-sm text-pino-suave">
        {pendientes === 0
          ? 'No tienes tareas pendientes en este módulo.'
          : `Tienes ${pendientes} ${pendientes === 1 ? 'tarea pendiente' : 'tareas pendientes'} por entregar.`}
      </p>

      <div className="mt-4 space-y-4">
        {datos.lecciones.map((l) => (
          <section key={l.idLeccion} className="overflow-hidden rounded-xl border border-borde bg-white">
            <h3 className="border-b border-borde bg-niebla/60 px-4 py-3 font-extrabold">{l.nombreLeccion}</h3>
            {l.tareas.length === 0 ? (
              <p className="px-4 py-5 text-sm text-pino-suave">Sin tareas en esta lección.</p>
            ) : (
              <ul className="divide-y divide-borde">
                {l.tareas.map((t) => {
                  const estado = estadoTarea(t)
                  return (
                    <li key={t.idRecurso}>
                      <Link to={`/mis-cursos/${idGrupo}/tareas/${t.idRecurso}`} className="flex items-center gap-3 px-4 py-3 hover:bg-niebla/60">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 font-bold">
                            <span className="truncate">{t.titulo}</span>
                            {t.archivo && <Paperclip size={14} className="shrink-0 text-pino-suave" aria-label="Con archivo" />}
                            {t.respuesta === 'AUDIO' && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800">
                                <Mic size={12} /> Oral
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-pino-suave">{plazo(t)}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold whitespace-nowrap ${estado.clase}`}>
                          {estado.texto}
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-pino-suave" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

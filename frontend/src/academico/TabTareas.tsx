import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronRight, FilePlus2, LoaderCircle, Mic, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import FormTarea from './FormTarea'
import { fechaHora } from './tareas'
import type { Tarea } from './tareas'

interface Leccion {
  idLeccion: number
  nombreLeccion: string
  tareas: (Tarea & { entregadas: number; porRevisar: number })[]
}

// Lecciones del módulo y sus tareas (RecursoController de Laravel)
export default function TabTareas({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const url = `/docente/grupos/${idGrupo}/modulos/${nroModulo}/lecciones`
  const [datos, setDatos] = useState<{ alumnos: number; lecciones: Leccion[] } | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [formLeccion, setFormLeccion] = useState<Leccion | 'nueva' | null>(null)
  const [nuevaTareaEn, setNuevaTareaEn] = useState<number | null>(null)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<{ alumnos: number; lecciones: Leccion[] }>(url)
      setDatos(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [url])

  useEffect(() => {
    let activo = true
    api
      .get<{ alumnos: number; lecciones: Leccion[] }>(url)
      .then(({ data }) => activo && setDatos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [url])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3500)
    return () => clearTimeout(t)
  }, [exito])

  async function eliminarLeccion(l: Leccion) {
    setError('')
    try {
      await api.delete(`/docente/lecciones/${l.idLeccion}`)
      setExito('Lección eliminada.')
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  const listo = (mensaje: string) => {
    setFormLeccion(null)
    setNuevaTareaEn(null)
    setExito(mensaje)
    void cargar()
  }

  if (!datos) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-20 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-pino-suave">Organiza el módulo en lecciones y deja tareas en cada una.</p>
        <Boton onClick={() => setFormLeccion('nueva')}>
          <Plus size={18} /> Nueva lección
        </Boton>
      </div>

      {(error || exito) && (
        <div className="mt-4">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      {datos.lecciones.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          Aún no hay lecciones en este módulo. Crea la primera, por ejemplo "Sesión 01 - Saberes previos".
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {datos.lecciones.map((l) => (
            <section key={l.idLeccion} className="overflow-hidden rounded-xl border border-borde bg-white">
              <header className="flex flex-wrap items-center gap-2 border-b border-borde bg-niebla/60 px-4 py-3">
                <h3 className="min-w-0 flex-1 font-extrabold">{l.nombreLeccion}</h3>
                <button onClick={() => setNuevaTareaEn(l.idLeccion)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-bold text-verde-oscuro hover:bg-menta">
                  <FilePlus2 size={16} /> Tarea
                </button>
                <button onClick={() => setFormLeccion(l)} className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro" aria-label={`Renombrar ${l.nombreLeccion}`}>
                  <Pencil size={16} />
                </button>
                <button onClick={() => eliminarLeccion(l)} className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error" aria-label={`Eliminar ${l.nombreLeccion}`}>
                  <Trash2 size={16} />
                </button>
              </header>
              {l.tareas.length === 0 ? (
                <p className="px-4 py-5 text-sm text-pino-suave">Sin tareas todavía.</p>
              ) : (
                <ul className="divide-y divide-borde">
                  {l.tareas.map((t) => (
                    <li key={t.idRecurso}>
                      <Link to={`/mis-grupos/${idGrupo}/tareas/${t.idRecurso}`} className="flex items-center gap-3 px-4 py-3 hover:bg-niebla/60">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 truncate font-bold">
                            {t.titulo}
                            {t.archivo && <Paperclip size={14} className="shrink-0 text-pino-suave" aria-label="Con archivo" />}
                            {t.respuesta === 'AUDIO' && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800">
                                <Mic size={12} /> Oral
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-pino-suave">
                            {t.fechaFin ? `Entrega hasta el ${fechaHora(t.fechaFin, t.horaFin)}` : 'Sin fecha límite'}
                          </p>
                        </div>
                        <div className="text-right text-sm">
                          <p className="tabular-nums">
                            {t.entregadas}/{datos.alumnos} entregadas
                          </p>
                          {t.porRevisar > 0 && <p className="font-bold text-amber-700">{t.porRevisar} por calificar</p>}
                        </div>
                        <ChevronRight size={18} className="shrink-0 text-pino-suave" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {formLeccion && (
        <FormLeccion
          url={url}
          leccion={formLeccion === 'nueva' ? null : formLeccion}
          onCerrar={() => setFormLeccion(null)}
          onGuardado={listo}
        />
      )}
      {nuevaTareaEn !== null && (
        <FormTarea idLeccion={nuevaTareaEn} tarea={null} onCerrar={() => setNuevaTareaEn(null)} onGuardado={listo} />
      )}
    </div>
  )
}

function FormLeccion({
  url,
  leccion,
  onCerrar,
  onGuardado,
}: {
  url: string
  leccion: Leccion | null
  onCerrar: () => void
  onGuardado: (m: string) => void
}) {
  const [nombre, setNombre] = useState(leccion?.nombreLeccion ?? '')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      if (leccion) await api.patch(`/docente/lecciones/${leccion.idLeccion}`, { nombreLeccion: nombre })
      else await api.post(url, { nombreLeccion: nombre })
      onGuardado(leccion ? 'Lección renombrada.' : 'Lección creada.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={leccion ? 'Renombrar lección' : 'Nueva lección'} abierto onCerrar={onCerrar}>
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <Campo
          id="nombreLeccion"
          etiqueta="Nombre de la lección"
          placeholder="Ej. Sesión 03 - Verbos regulares"
          maxLength={91}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          autoFocus
          required
        />
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            {leccion ? 'Guardar' : 'Crear lección'}
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowRightLeft, Check, ChevronLeft, Eye, LoaderCircle, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import Avatar from '../../components/Avatar'
import Modal from '../../components/Modal'
import { Aviso, Boton, Campo } from '../../components/ui'
import FormCuestionario from '../../examenes/FormCuestionario'
import FormPregunta from '../../examenes/FormPregunta'
import PreguntaResuelta from '../../examenes/PreguntaResuelta'
import { momento } from '../../estudiante/tipos'
import { NOMBRE_PREGUNTA, NOMBRE_TIPO, disponibilidad, puntos } from '../../examenes/tipos'
import type { AjustesDocente, IntentoResumen, Pregunta } from '../../examenes/tipos'

interface Alumno {
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string; fotoEst: string | null }
  mejorNota: number | null
  intentos: IntentoResumen[]
}

interface Detalle {
  cuestionario: AjustesDocente
  leccion: { idLeccion: number; nombreLeccion: string; nroModulo: number }
  grupo: { idGrupo: number; nombreGrupo: string; curso: { nomCur: string } | null }
  puntajeTotal: number
  preguntas: Pregunta[]
  alumnos: Alumno[]
}

const PESTANAS = [
  { id: 'preguntas', texto: 'Preguntas' },
  { id: 'resultados', texto: 'Resultados' },
] as const

// Docente → un examen: preguntas y resultados (crear_cuestionario de Laravel)
export default function ExamenDocente() {
  const { id, idExamen } = useParams()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useSearchParams()
  const pestana = PESTANAS.find((p) => p.id === busqueda.get('ver'))?.id ?? 'preguntas'
  const [d, setD] = useState<Detalle | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState(busqueda.get('nuevo') ? 'Examen creado. Ahora agrega sus preguntas.' : '')
  const [editando, setEditando] = useState(false)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [formPregunta, setFormPregunta] = useState<Pregunta | 'nueva' | null>(null)
  const [viendo, setViendo] = useState<{ alumno: string; idIntento: number } | null>(null)
  const [poniendoNota, setPoniendoNota] = useState<{ alumno: string; intento: IntentoResumen } | null>(null)
  const [pasando, setPasando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Detalle>(`/docente/cuestionarios/${idExamen}`)
      setD(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [idExamen])

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/docente/cuestionarios/${idExamen}`)
      .then(({ data }) => activo && setD(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idExamen])

  // El aviso de "examen creado" se muestra una sola vez
  useEffect(() => {
    if (busqueda.get('nuevo')) setBusqueda({}, { replace: true })
  }, [busqueda, setBusqueda])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 4000)
    return () => clearTimeout(t)
  }, [exito])

  const listo = (mensaje: string) => {
    setError('')
    setExito(mensaje)
    void cargar()
  }

  async function accion(fn: () => Promise<{ data: { mensaje: string } }>) {
    setError('')
    try {
      const { data } = await fn()
      listo(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  async function eliminarExamen() {
    try {
      await api.delete(`/docente/cuestionarios/${idExamen}`)
      navegar(`/mis-grupos/${id}/modulos/${d?.leccion.nroModulo}?ver=examenes`)
    } catch (err) {
      setError(mensajeDeError(err))
      setConfirmarBorrar(false)
    }
  }

  async function pasarNotas() {
    setPasando(true)
    await accion(() => api.post(`/docente/cuestionarios/${idExamen}/pasar-notas`))
    setPasando(false)
  }

  if (!d) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const c = d.cuestionario
  const intentos = d.alumnos.reduce((s, a) => s + a.intentos.length, 0)
  const bloqueado = intentos > 0
  const rindieron = d.alumnos.filter((a) => a.intentos.length > 0).length
  const vaAlRegistro = c.tipo !== 'PRÁCTICA'

  return (
    <div>
      <Link
        to={`/mis-grupos/${id}/modulos/${d.leccion.nroModulo}?ver=examenes`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Módulo {d.leccion.nroModulo}, {d.leccion.nombreLeccion}
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <span className="rounded-full bg-menta px-2.5 py-1 text-xs font-bold text-verde-oscuro">{NOMBRE_TIPO[c.tipo] ?? c.tipo}</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight break-words">{c.titulo}</h1>
          <p className="mt-1 text-pino-suave">
            {d.grupo.curso?.nomCur}, grupo {d.grupo.nombreGrupo}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Boton variante="secundario" onClick={() => setEditando(true)}>
            <Pencil size={16} /> Editar
          </Boton>
          {confirmarBorrar ? (
            <Boton variante="peligro" onClick={eliminarExamen}>
              Confirmar
            </Boton>
          ) : (
            <Boton variante="secundario" onClick={() => setConfirmarBorrar(true)} aria-label="Eliminar examen">
              <Trash2 size={16} />
            </Boton>
          )}
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Tiempo', `${c.minutos} min`],
          ['Intentos', String(c.intentos)],
          ['Por página', `${c.porPagina} ${c.porPagina === 1 ? 'pregunta' : 'preguntas'}`],
          ['Puntaje total', `${d.puntajeTotal} pts`],
        ].map(([t, v]) => (
          <div key={t} className="rounded-xl border border-borde bg-white px-4 py-3">
            <dt className="text-sm text-pino-suave">{t}</dt>
            <dd className="font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-pino-suave">
        {disponibilidad(c)}
        {c.revisarPreguntas ? ' · Puede volver atrás' : ' · Solo avanza'}
        {c.verResultados ? ' · Ve las respuestas correctas' : ''}
        {c.aleatorio ? ' · Orden aleatorio' : ''}
      </p>
      {c.descripcion && <p className="mt-3 rounded-xl border border-borde bg-white p-4 break-words whitespace-pre-line">{c.descripcion}</p>}

      {(exito || error) && (
        <div className="mt-5">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      <div role="tablist" aria-label="Secciones del examen" className="mt-6 flex gap-1 overflow-x-auto border-b border-borde">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setBusqueda({ ver: p.id }, { replace: true })}
            className={`-mb-px border-b-2 px-4 py-2.5 font-bold whitespace-nowrap ${
              pestana === p.id ? 'border-verde text-verde-oscuro' : 'border-transparent text-pino-suave hover:text-pino'
            }`}
          >
            {p.texto}
            {p.id === 'resultados' && rindieron > 0 && (
              <span className="ml-1.5 rounded-full bg-niebla px-1.5 text-sm tabular-nums">{rindieron}</span>
            )}
          </button>
        ))}
      </div>

      {pestana === 'preguntas' ? (
        <div role="tabpanel" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-pino-suave">
              {d.preguntas.length} {d.preguntas.length === 1 ? 'pregunta' : 'preguntas'} · suman{' '}
              <strong className={vaAlRegistro && d.puntajeTotal !== 20 ? 'text-amber-700' : 'text-pino'}>{d.puntajeTotal} puntos</strong>
              {vaAlRegistro && d.puntajeTotal !== 20 && ' (para pasarlo al registro de notas debe sumar 20)'}
            </p>
            {!bloqueado && (
              <Boton onClick={() => setFormPregunta('nueva')}>
                <Plus size={18} /> Nueva pregunta
              </Boton>
            )}
          </div>
          {bloqueado && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Lock size={16} className="mt-0.5 shrink-0" />
              Ya hay alumnos que dieron este examen, así que las preguntas quedan bloqueadas para no alterar sus notas. Para
              corregirlas, elimina primero sus intentos en Resultados.
            </p>
          )}

          {d.preguntas.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
              El examen no tiene preguntas. Tus alumnos lo podrán dar cuando agregues al menos una.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {d.preguntas.map((p, i) => (
                <li key={p.idPregunta} className="rounded-xl border border-borde bg-white p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-niebla text-sm font-extrabold">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold break-words whitespace-pre-line">{p.enunciado}</p>
                      <p className="mt-0.5 text-sm text-pino-suave">
                        {NOMBRE_PREGUNTA[p.tipo] ?? p.tipo} · {p.puntaje} {p.puntaje === 1 ? 'punto' : 'puntos'}
                      </p>
                    </div>
                    {!bloqueado && (
                      <div className="flex shrink-0">
                        <button
                          onClick={() => setFormPregunta(p)}
                          className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                          aria-label={`Editar pregunta ${i + 1}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => accion(() => api.delete(`/docente/preguntas/${p.idPregunta}`))}
                          className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                          aria-label={`Eliminar pregunta ${i + 1}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                  <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 sm:pl-10">
                    {p.opciones.map((o) => (
                      <li
                        key={o.idRespuesta}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                          o.correcta ? 'border-verde bg-menta/60 font-bold' : 'border-borde'
                        }`}
                      >
                        {o.correcta ? <Check size={16} className="shrink-0 text-verde-oscuro" /> : <span className="w-4 shrink-0" />}
                        <span className="min-w-0 break-words">{o.texto}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <div role="tabpanel" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-pino-suave">
              {rindieron} de {d.alumnos.length} alumnos lo dieron. Se toma la mejor nota de cada uno.
            </p>
            {vaAlRegistro && (
              <Boton variante="secundario" onClick={pasarNotas} cargando={pasando} disabled={rindieron === 0}>
                <ArrowRightLeft size={16} /> Pasar a la columna {c.tipo === 'EXAMEN FINAL' ? 'Examen' : 'Recuperación'}
              </Boton>
            )}
          </div>

          <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
            {d.alumnos.map((a) => (
              <li key={a.estudiante.idEstudiante} className="p-4">
                <div className="flex items-center gap-3">
                  <Avatar nombre={a.estudiante.nomEst} foto={a.estudiante.fotoEst} />
                  <p className="min-w-0 flex-1 truncate font-bold">{a.estudiante.nomEst}</p>
                  {a.mejorNota !== null ? (
                    <span className="rounded-lg bg-menta px-3 py-1 font-extrabold text-verde-oscuro tabular-nums">
                      {puntos(a.mejorNota)}
                      <span className="text-sm font-semibold"> / {d.puntajeTotal}</span>
                    </span>
                  ) : (
                    <span className="text-sm text-pino-suave/70">{a.intentos.length ? 'En curso' : 'No lo dio'}</span>
                  )}
                </div>
                {a.intentos.length > 0 && (
                  <ul className="mt-2 space-y-1 sm:pl-12">
                    {a.intentos.map((i, n) => (
                      <li key={i.idEstCuestionario} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-niebla/70 px-3 py-2 text-sm">
                        <span className="font-bold">Intento {n + 1}</span>
                        <span className="text-pino-suave">
                          {i.enCurso ? `Empezó ${momento(i.inicio)}, en curso` : `Entregó ${momento(i.entrega ?? i.inicio)}`}
                        </span>
                        {i.nota !== null && <span className="font-extrabold tabular-nums">{puntos(i.nota)} pts</span>}
                        {i.comentario && <span className="min-w-0 truncate text-pino-suave italic">"{i.comentario}"</span>}
                        <span className="ml-auto flex gap-1">
                          <button
                            onClick={() => setViendo({ alumno: a.estudiante.nomEst, idIntento: i.idEstCuestionario })}
                            className="rounded-md p-1.5 text-pino-suave hover:bg-white hover:text-verde-oscuro"
                            aria-label={`Ver respuestas del intento ${n + 1} de ${a.estudiante.nomEst}`}
                            title="Ver respuestas"
                          >
                            <Eye size={16} />
                          </button>
                          {!i.enCurso && (
                            <button
                              onClick={() => setPoniendoNota({ alumno: a.estudiante.nomEst, intento: i })}
                              className="rounded-md p-1.5 text-pino-suave hover:bg-white hover:text-verde-oscuro"
                              aria-label={`Cambiar nota del intento ${n + 1} de ${a.estudiante.nomEst}`}
                              title="Cambiar nota"
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                          <BorrarIntento
                            etiqueta={`Eliminar intento ${n + 1} de ${a.estudiante.nomEst}`}
                            onBorrar={() => accion(() => api.delete(`/docente/intentos/${i.idEstCuestionario}`))}
                          />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {editando && (
        <FormCuestionario
          idLeccion={d.leccion.idLeccion}
          cuestionario={c}
          onCerrar={() => setEditando(false)}
          onGuardado={(_, m) => {
            setEditando(false)
            listo(m)
          }}
        />
      )}
      {formPregunta && (
        <FormPregunta
          idCuestionario={c.idCuestionario}
          pregunta={formPregunta === 'nueva' ? null : formPregunta}
          onCerrar={() => setFormPregunta(null)}
          onGuardado={(m) => {
            setFormPregunta(null)
            listo(m)
          }}
        />
      )}
      {viendo && <VerIntento {...viendo} onCerrar={() => setViendo(null)} />}
      {poniendoNota && (
        <CambiarNota
          {...poniendoNota}
          onCerrar={() => setPoniendoNota(null)}
          onGuardado={(m) => {
            setPoniendoNota(null)
            listo(m)
          }}
        />
      )}
    </div>
  )
}

function BorrarIntento({ etiqueta, onBorrar }: { etiqueta: string; onBorrar: () => void }) {
  const [confirmar, setConfirmar] = useState(false)
  return confirmar ? (
    <span className="flex items-center gap-1">
      <button onClick={onBorrar} className="rounded-md bg-error px-2 py-1 text-xs font-bold text-white">
        Eliminar
      </button>
      <button onClick={() => setConfirmar(false)} className="rounded-md px-2 py-1 text-xs font-bold text-pino-suave">
        No
      </button>
    </span>
  ) : (
    <button
      onClick={() => setConfirmar(true)}
      className="rounded-md p-1.5 text-pino-suave hover:bg-white hover:text-error"
      aria-label={etiqueta}
      title="Eliminar intento (podrá volver a darlo)"
    >
      <Trash2 size={16} />
    </button>
  )
}

interface DatosIntento {
  intento: IntentoResumen
  preguntas: (Pregunta & { correcta: boolean })[]
}

function VerIntento({ alumno, idIntento, onCerrar }: { alumno: string; idIntento: number; onCerrar: () => void }) {
  const [datos, setDatos] = useState<DatosIntento | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<DatosIntento>(`/docente/intentos/${idIntento}`)
      .then(({ data }) => activo && setDatos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idIntento])

  return (
    <Modal titulo={`Respuestas de ${alumno}`} abierto onCerrar={onCerrar} ancho="grande">
      {!datos ? (
        error ? (
          <Aviso texto={error} />
        ) : (
          <div className="grid place-items-center py-10 text-verde">
            <LoaderCircle className="animate-spin" size={26} />
          </div>
        )
      ) : (
        <div>
          <p className="text-pino-suave">
            {datos.intento.enCurso ? 'Todavía lo está dando.' : `Nota: `}
            {datos.intento.nota !== null && <strong className="text-pino">{puntos(datos.intento.nota)} pts</strong>}
          </p>
          <ol className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto">
            {datos.preguntas.map((p, i) => (
              <PreguntaResuelta key={p.idPregunta} numero={i + 1} p={{ ...p, bien: p.correcta }} />
            ))}
          </ol>
        </div>
      )}
    </Modal>
  )
}

function CambiarNota({
  alumno,
  intento,
  onCerrar,
  onGuardado,
}: {
  alumno: string
  intento: IntentoResumen
  onCerrar: () => void
  onGuardado: (m: string) => void
}) {
  const [nota, setNota] = useState(intento.nota === null ? '' : String(intento.nota))
  const [comentario, setComentario] = useState(intento.comentario ?? '')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    try {
      const { data } = await api.put<{ mensaje: string }>(`/docente/intentos/${intento.idEstCuestionario}/nota`, {
        nota: Number(nota),
        comentario,
      })
      onGuardado(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={`Nota de ${alumno}`} abierto onCerrar={onCerrar}>
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <Campo id="notaIntento" etiqueta="Nota" type="number" min={0} max={100} step="0.5" value={nota} onChange={(e) => setNota(e.target.value)} autoFocus required />
        <Campo id="comentarioIntento" etiqueta="Comentario para el alumno (opcional)" maxLength={250} value={comentario} onChange={(e) => setComentario(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            Guardar nota
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

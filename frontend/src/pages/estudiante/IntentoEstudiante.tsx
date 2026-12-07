import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronLeft, ChevronRight, CloudCheck, LoaderCircle, Send, Timer } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import Modal from '../../components/Modal'
import { Aviso, Boton } from '../../components/ui'
import { momento } from '../../estudiante/tipos'
import PreguntaResuelta from '../../examenes/PreguntaResuelta'
import { NOMBRE_PREGUNTA, puntos, reloj } from '../../examenes/tipos'
import type { Ajustes, Pregunta } from '../../examenes/tipos'

interface Base {
  idEstCuestionario: number
  cuestionario: Ajustes & { volverAtras: boolean; puntajeTotal: number }
  inicio: string
}
interface EnCurso extends Base {
  estado: 'EN_CURSO'
  segundosRestantes: number
  preguntas: Pregunta[]
}
interface Terminado extends Base {
  estado: 'TERMINADO'
  entrega: string | null
  nota: number | null
  comentario: string | null
  verResultados: boolean
  preguntas: Pregunta[]
}
type Datos = EnCurso | Terminado

// Estudiante → dar el examen o ver su resultado (ingresar_examen de Laravel)
export default function IntentoEstudiante() {
  const { id, idIntento } = useParams()
  const [datos, setDatos] = useState<{ d: Datos; fin: number } | null>(null)
  const [error, setError] = useState('')

  const recibir = useCallback((d: Datos) => {
    setDatos({ d, fin: Date.now() + (d.estado === 'EN_CURSO' ? d.segundosRestantes * 1000 : 0) })
  }, [])

  useEffect(() => {
    let activo = true
    api
      .get<Datos>(`/estudiante/intentos/${idIntento}`)
      .then(({ data }) => activo && recibir(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idIntento, recibir])

  if (!datos) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const { d } = datos
  const volver = `/mis-cursos/${id}/examenes/${d.cuestionario.idCuestionario}`

  return d.estado === 'EN_CURSO' ? (
    <Resolver key={d.idEstCuestionario} d={d} fin={datos.fin} onTerminado={recibir} />
  ) : (
    <Resultado d={d} volver={volver} />
  )
}

// ───────────── Dando el examen ─────────────

function Resolver({ d, fin, onTerminado }: { d: EnCurso; fin: number; onTerminado: (d: Datos) => void }) {
  const c = d.cuestionario
  const [respuestas, setRespuestas] = useState<Record<number, number[]>>(() =>
    Object.fromEntries(d.preguntas.map((p) => [p.idPregunta, p.marcadas ?? []])),
  )
  const [pagina, setPagina] = useState(0)
  const [restante, setRestante] = useState(() => Math.max(0, Math.round((fin - Date.now()) / 1000)))
  const [pendientes, setPendientes] = useState(0)
  const [errorGuardar, setErrorGuardar] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [entregando, setEntregando] = useState(false)
  const guardados = useRef<Set<Promise<unknown>>>(new Set())
  const enviado = useRef(false)

  const entregar = useCallback(async () => {
    if (enviado.current) return
    enviado.current = true
    setEntregando(true)
    // espera a que terminen de guardarse las últimas respuestas
    await Promise.allSettled([...guardados.current])
    try {
      const { data } = await api.post<Datos>(`/estudiante/intentos/${d.idEstCuestionario}/entregar`)
      window.scrollTo({ top: 0 })
      onTerminado(data)
    } catch (err) {
      enviado.current = false
      setEntregando(false)
      setConfirmar(false)
      setErrorGuardar(mensajeDeError(err))
    }
  }, [d.idEstCuestionario, onTerminado])

  // Reloj: al llegar a cero se entrega solo
  useEffect(() => {
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((fin - Date.now()) / 1000))
      setRestante(s)
      if (s === 0) {
        clearInterval(t)
        void entregar()
      }
    }, 1000)
    return () => clearInterval(t)
  }, [fin, entregar])

  function marcar(p: Pregunta, idRespuesta: number) {
    const actuales = respuestas[p.idPregunta] ?? []
    const nuevas =
      p.tipo === 'OPCION MÚLTIPLE'
        ? actuales.includes(idRespuesta)
          ? actuales.filter((x) => x !== idRespuesta)
          : [...actuales, idRespuesta]
        : [idRespuesta]
    setRespuestas({ ...respuestas, [p.idPregunta]: nuevas })
    setPendientes((n) => n + 1)
    const envio = api
      .put(`/estudiante/intentos/${d.idEstCuestionario}/respuestas`, { idPregunta: p.idPregunta, respuestas: nuevas })
      .then(() => setErrorGuardar(''))
      .catch((err) => setErrorGuardar(`No se pudo guardar tu respuesta: ${mensajeDeError(err)}`))
      .finally(() => {
        guardados.current.delete(envio)
        setPendientes((n) => n - 1)
      })
    guardados.current.add(envio)
  }

  const porPagina = Math.max(1, c.porPagina)
  const paginas = Math.max(1, Math.ceil(d.preguntas.length / porPagina))
  const visibles = d.preguntas.slice(pagina * porPagina, (pagina + 1) * porPagina)
  const respondidas = d.preguntas.filter((p) => (respuestas[p.idPregunta] ?? []).length > 0).length
  const sinResponder = d.preguntas.length - respondidas
  const ultima = pagina === paginas - 1
  const poco = restante <= 60

  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-14 z-10 -mx-4 border-b border-borde bg-niebla/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8 lg:top-0">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold">{c.titulo}</p>
            <p className="flex items-center gap-1.5 text-sm text-pino-suave">
              {respondidas} de {d.preguntas.length} respondidas
              {pendientes > 0 ? (
                <LoaderCircle size={14} className="animate-spin" aria-label="Guardando" />
              ) : (
                respondidas > 0 && <CloudCheck size={15} className="text-verde" aria-label="Guardado" />
              )}
            </p>
          </div>
          <span
            role="timer"
            aria-label="Tiempo restante"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-lg font-extrabold tabular-nums ${
              poco ? 'bg-error text-white' : 'bg-white text-pino ring-1 ring-borde'
            }`}
          >
            <Timer size={18} /> {reloj(restante)}
          </span>
        </div>
      </div>

      {errorGuardar && (
        <div className="mt-4">
          <Aviso texto={errorGuardar} />
        </div>
      )}

      <ol className="mt-5 space-y-4" start={pagina * porPagina + 1}>
        {visibles.map((p, i) => {
          const numero = pagina * porPagina + i + 1
          const multiple = p.tipo === 'OPCION MÚLTIPLE'
          const elegidas = respuestas[p.idPregunta] ?? []
          return (
            <li key={p.idPregunta} className="rounded-xl border border-borde bg-white p-4 sm:p-5">
              <fieldset>
                <legend className="flex w-full items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-niebla text-sm font-extrabold">{numero}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold break-words whitespace-pre-line">{p.enunciado}</span>
                    <span className="mt-0.5 block text-sm text-pino-suave">
                      {multiple ? 'Marca todas las correctas' : NOMBRE_PREGUNTA[p.tipo] ?? p.tipo} · {p.puntaje}{' '}
                      {p.puntaje === 1 ? 'punto' : 'puntos'}
                    </span>
                  </span>
                </legend>
                <div className="mt-3 space-y-2 sm:pl-10">
                  {p.opciones.map((o) => {
                    const marcada = elegidas.includes(o.idRespuesta)
                    return (
                      <label
                        key={o.idRespuesta}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                          marcada ? 'border-verde bg-menta/60' : 'border-borde hover:bg-niebla'
                        }`}
                      >
                        <input
                          type={multiple ? 'checkbox' : 'radio'}
                          name={`p${p.idPregunta}`}
                          checked={marcada}
                          onChange={() => marcar(p, o.idRespuesta)}
                          disabled={entregando}
                          className="size-5 shrink-0 accent-verde"
                        />
                        <span className="min-w-0 break-words">{o.texto}</span>
                      </label>
                    )
                  })}
                </div>
              </fieldset>
            </li>
          )
        })}
      </ol>

      <div className="mt-5 flex items-center gap-2">
        {c.volverAtras && pagina > 0 && (
          <Boton variante="secundario" onClick={() => setPagina(pagina - 1)}>
            <ChevronLeft size={18} /> Anterior
          </Boton>
        )}
        <span className="flex-1 text-center text-sm text-pino-suave tabular-nums">
          {paginas > 1 && `Página ${pagina + 1} de ${paginas}`}
        </span>
        {ultima ? (
          <Boton onClick={() => setConfirmar(true)} cargando={entregando}>
            <Send size={17} /> Entregar
          </Boton>
        ) : (
          <Boton
            onClick={() => {
              setPagina(pagina + 1)
              window.scrollTo({ top: 0 })
            }}
          >
            Siguiente <ChevronRight size={18} />
          </Boton>
        )}
      </div>
      {!c.volverAtras && !ultima && <p className="mt-2 text-right text-sm text-pino-suave">Al avanzar no podrás volver a esta página.</p>}

      <Modal titulo="¿Entregar el examen?" abierto={confirmar} onCerrar={() => setConfirmar(false)}>
        <div className="space-y-4">
          <p className="text-pino-suave">
            {sinResponder === 0
              ? 'Respondiste todas las preguntas.'
              : `Te ${sinResponder === 1 ? 'falta 1 pregunta' : `faltan ${sinResponder} preguntas`} por responder.`}{' '}
            Después de entregar ya no podrás cambiar tus respuestas.
          </p>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setConfirmar(false)}>
              Seguir respondiendo
            </Boton>
            <Boton onClick={entregar} cargando={entregando}>
              Entregar
            </Boton>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ───────────── Resultado ─────────────

function Resultado({ d, volver }: { d: Terminado; volver: string }) {
  return (
    <div className="mx-auto max-w-3xl">
      <Link to={volver} className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> {d.cuestionario.titulo}
      </Link>

      <div className="mt-4 rounded-xl bg-pino p-5 text-white sm:flex sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-white/70">Tu puntaje</p>
          <p className="mt-1 text-5xl font-extrabold tabular-nums">
            {d.nota === null ? '—' : puntos(d.nota)}
            <span className="text-2xl text-white/70"> / {d.cuestionario.puntajeTotal}</span>
          </p>
        </div>
        <p className="mt-3 text-sm text-white/80 sm:mt-0 sm:text-right">
          Empezaste {momento(d.inicio)}
          <br />
          Entregado {d.entrega ? momento(d.entrega) : '—'}
        </p>
      </div>

      {d.comentario && (
        <p className="mt-4 rounded-xl border border-borde bg-white p-4 break-words">
          <strong>Comentario del docente:</strong> {d.comentario}
        </p>
      )}

      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Tus respuestas</h2>
      {!d.verResultados && <p className="mt-0.5 text-pino-suave">Tu docente no muestra las respuestas correctas en este examen.</p>}
      <ol className="mt-3 space-y-3">
        {d.preguntas.map((p, i) => (
          <PreguntaResuelta key={p.idPregunta} numero={i + 1} p={p} />
        ))}
      </ol>
    </div>
  )
}

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ChevronLeft, Clock, Download, FileUp, ListChecks, LoaderCircle, Lock, Mic, RotateCcw, TimerOff } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { urlArchivo } from '../../lib/descargar'
import { Aviso, Boton } from '../../components/ui'
import { esAudio, fechaHora, nombreVisible, textoTardia } from '../../academico/tareas'
import type { Criterio } from '../../academico/tareas'
import Grabadora from '../../components/Grabadora'
import { estadoTarea, momento, plazo } from '../../estudiante/tipos'
import type { GrupoResumen, MiTarea } from '../../estudiante/tipos'

interface Detalle extends MiTarea {
  ahora: string
  grupo: GrupoResumen
  leccion: { idLeccion: number; nombreLeccion: string; nroModulo: number }
  rubrica: Criterio[]
  puntos: { idCriterio: number; puntos: number }[]
}

const FORMATOS = ['.pdf', '.doc', '.docx']
const MAXIMO = 2 * 1024 * 1024

// Estudiante → una tarea: ver la consigna, entregarla o reemplazar la entrega
// (entrega_tarea y corregir_tarea de Laravel)
export default function TareaEstudiante() {
  const { id, idTarea } = useParams()
  const [d, setD] = useState<Detalle | null>(null)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/estudiante/tareas/${idTarea}`)
      .then(({ data }) => activo && setD(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idTarea, version])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 4000)
    return () => clearTimeout(t)
  }, [exito])

  if (!d) {
    return error ? (
      <div>
        <Link to="/mis-cursos" className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
          <ChevronLeft size={18} /> Mis cursos
        </Link>
        <div className="mt-6">
          <Aviso texto={error} />
        </div>
      </div>
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const estado = estadoTarea(d)
  const e = d.entrega
  // Se puede entregar en plazo, fuera de plazo si el docente lo acepta, o para corregir lo que devolvió
  const puedeEntregar = !e?.fechaRevision && (d.ventana === 'ABIERTA' || d.ventana === 'TARDE' || Boolean(e?.devuelta))
  const tardia = textoTardia(d)
  const calificada = Boolean(e?.fechaRevision)

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/mis-cursos/${id}/modulos/${d.leccion.nroModulo}?ver=tareas`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Módulo {d.leccion.nroModulo}, {d.leccion.nombreLeccion}
      </Link>

      <div className="mt-4 flex items-start justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-extrabold tracking-tight break-words">{d.titulo}</h1>
        <span className={`mt-1.5 shrink-0 rounded-full px-3 py-1 text-sm font-bold ${estado.clase}`}>{estado.texto}</span>
      </div>
      <p className="mt-1 text-pino-suave">
        {d.grupo.curso?.nomCur}, grupo {d.grupo.nombreGrupo}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <p className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-borde">
          <Clock size={15} className="text-pino-suave" /> {plazo(d)}
        </p>
        {d.respuesta === 'AUDIO' && (
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-sky-100 px-3 py-1.5 text-sm font-bold text-sky-800">
            <Mic size={15} /> Tarea oral: respondes grabando tu voz
          </p>
        )}
        {tardia && d.ventana === 'ABIERTA' && !e && (
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-sm font-semibold text-orange-800">
            <TimerOff size={15} /> Si se te pasa la fecha: {tardia.charAt(0).toLowerCase() + tardia.slice(1)}
          </p>
        )}
      </div>

      {exito && (
        <div className="mt-5">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}

      {(d.descripcion || d.archivo) && (
        <div className="mt-5 rounded-xl border border-borde bg-white p-5">
          <h2 className="text-sm font-bold text-pino-suave">Indicaciones</h2>
          {d.descripcion && <p className="mt-1.5 break-words whitespace-pre-line">{d.descripcion}</p>}
          {d.archivo && esAudio(d.archivo) && (
            <audio controls preload="metadata" src={urlArchivo('tareas', d.archivo)} className="mt-3 w-full" aria-label="Audio de la tarea" />
          )}
          {d.archivo && (
            <a
              href={urlArchivo('tareas', d.archivo)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
            >
              <Download size={16} className="shrink-0" /> <span className="truncate">{nombreVisible(d.archivo)}</span>
            </a>
          )}
        </div>
      )}

      {d.rubrica.length > 0 && (
        <section className="mt-5 rounded-xl border border-borde bg-white p-5">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-pino-suave">
            <ListChecks size={16} /> {calificada ? 'Tu calificación por criterio' : 'Cómo te van a calificar'}
          </h2>
          <ul className="mt-2 divide-y divide-borde">
            {d.rubrica.map((c) => {
              const p = d.puntos.find((x) => x.idCriterio === c.idCriterio)
              return (
                <li key={c.idCriterio} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-bold">{c.nombre}</span>
                    {c.descripcion && <span className="block text-sm text-pino-suave">{c.descripcion}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {calificada && p ? (
                      <>
                        <b className="text-verde-oscuro">{p.puntos}</b> <span className="text-pino-suave">/ {c.puntaje}</span>
                      </>
                    ) : (
                      <span className="text-pino-suave">{c.puntaje} pts</span>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {e && (
        <section className="mt-5 rounded-xl border border-borde bg-white p-5">
          <h2 className="text-lg font-extrabold">Mi entrega</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-pino-suave">
            Enviada el {momento(e.fechaEntrega)}
            {e.tarde && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-800">Fuera de plazo</span>}
          </p>
          {esAudio(e.archivo) ? (
            <audio controls preload="metadata" src={urlArchivo('entrega_tareas', e.archivo)} className="mt-3 w-full" aria-label="Escuchar mi entrega" />
          ) : (
            <a
              href={urlArchivo('entrega_tareas', e.archivo)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
            >
              <Download size={16} className="shrink-0" /> <span className="truncate">{nombreVisible(e.archivo)}</span>
            </a>
          )}
          {e.comentario && <p className="mt-3 break-words text-pino-suave">"{e.comentario}"</p>}

          {e.devuelta && (
            <div className="mt-4 rounded-xl bg-orange-50 p-4 text-orange-900">
              <p className="flex items-center gap-2 font-bold">
                <RotateCcw size={17} /> Tu docente te pidió corregirla{e.fechaDevolucion ? ` (${momento(e.fechaDevolucion)})` : ''}
              </p>
              {e.comentarioDocente && <p className="mt-1.5 break-words whitespace-pre-line">{e.comentarioDocente}</p>}
              {e.audioDocente && (
                <audio controls preload="metadata" src={urlArchivo('comentarios_voz', e.audioDocente)} className="mt-2 w-full" aria-label="Comentario de voz de tu docente" />
              )}
              <p className="mt-2 text-sm">Corrige tu trabajo y envíalo otra vez aquí abajo.</p>
            </div>
          )}

          {e.fechaRevision && (
            <div className="mt-4 rounded-xl bg-menta p-4">
              <div className="flex items-start gap-4">
                <div className="text-center">
                  <p className="text-4xl font-extrabold text-verde-oscuro tabular-nums">{e.nota}</p>
                  <p className="text-xs font-semibold text-verde-oscuro/80">de 20</p>
                </div>
                <div className="min-w-0">
                  <p className="font-bold">Calificada el {momento(e.fechaRevision)}</p>
                  {e.tarde && e.notaBase !== null && e.notaBase !== e.nota && (
                    <p className="mt-0.5 text-sm text-verde-oscuro/90 tabular-nums">
                      {e.notaBase} − {Math.round((e.notaBase - (e.nota ?? 0)) * 10) / 10} por entregar fuera de plazo
                    </p>
                  )}
                  {e.comentarioDocente ? (
                    <p className="mt-1 break-words whitespace-pre-line">{e.comentarioDocente}</p>
                  ) : (
                    !e.audioDocente && <p className="mt-1 text-pino-suave">Tu docente no dejó comentarios.</p>
                  )}
                </div>
              </div>
              {e.audioDocente && (
                <div className="mt-3">
                  <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-verde-oscuro">
                    <Mic size={15} /> Comentario de voz de tu docente
                  </p>
                  <audio controls preload="metadata" src={urlArchivo('comentarios_voz', e.audioDocente)} className="w-full" aria-label="Comentario de voz de tu docente" />
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {puedeEntregar && d.ventana === 'TARDE' && !e?.devuelta && (
        <p className="mt-5 flex items-start gap-2 rounded-xl bg-orange-50 px-4 py-3 text-orange-900">
          <TimerOff size={18} className="mt-0.5 shrink-0" />
          <span>
            La fecha límite ya pasó. Todavía puedes entregar
            {d.finTarde ? ` hasta el ${fechaHora(d.finTarde.slice(0, 10), d.finTarde.slice(11, 16))}` : ''}, pero quedará como entrega tardía
            {d.descuentoTarde > 0 ? ` y se descontarán ${d.descuentoTarde} ${d.descuentoTarde === 1 ? 'punto' : 'puntos'} de tu nota` : ''}.
          </span>
        </p>
      )}

      {puedeEntregar ? (
        <FormEntrega
          key={e?.fechaEntrega ?? 'nueva'}
          idTarea={d.idRecurso}
          oral={d.respuesta === 'AUDIO'}
          reemplazar={Boolean(e)}
          corregir={Boolean(e?.devuelta)}
          comentarioInicial={e?.comentario ?? ''}
          onListo={(mensaje) => {
            setExito(mensaje)
            setVersion((v) => v + 1)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      ) : (
        !e?.fechaRevision && (
          <p className="mt-5 flex items-center gap-2 rounded-xl border border-dashed border-borde bg-white px-5 py-4 text-pino-suave">
            <Lock size={17} className="shrink-0" />
            {d.ventana === 'PRONTO'
              ? 'Todavía no puedes entregar esta tarea. Vuelve cuando se abra.'
              : e
                ? 'El plazo terminó; tu entrega quedó registrada.'
                : 'El plazo de entrega terminó y no se registró tu tarea.'}
          </p>
        )
      )}
    </div>
  )
}

function FormEntrega({
  idTarea,
  oral,
  reemplazar,
  corregir,
  comentarioInicial,
  onListo,
}: {
  idTarea: number
  oral: boolean
  reemplazar: boolean
  corregir: boolean
  comentarioInicial: string
  onListo: (m: string) => void
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [comentario, setComentario] = useState(comentarioInicial)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  function elegir(f: File | undefined) {
    setError('')
    if (!f) return setArchivo(null)
    const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase()
    if (!FORMATOS.includes(ext)) {
      setArchivo(null)
      return setError('El archivo debe ser PDF o Word (.doc, .docx).')
    }
    if (f.size > MAXIMO) {
      setArchivo(null)
      return setError(`El archivo pesa ${(f.size / 1024 / 1024).toFixed(1)} MB; el máximo es 2 MB.`)
    }
    setArchivo(f)
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (!archivo) return setError(oral ? 'Graba tu respuesta o sube un audio.' : 'Elige el archivo de tu tarea.')
    setError('')
    setEnviando(true)
    const datos = new FormData()
    datos.append('archivo', archivo)
    datos.append('comentario', comentario)
    try {
      const url = `/estudiante/tareas/${idTarea}/entrega`
      const { data } = reemplazar
        ? await api.put<{ mensaje: string }>(url, datos)
        : await api.post<{ mensaje: string }>(url, datos)
      onListo(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="mt-5 space-y-4 rounded-xl border border-borde bg-white p-5">
      <div>
        <h2 className="text-lg font-extrabold">
          {corregir ? 'Enviar mi corrección' : reemplazar ? 'Reemplazar mi entrega' : oral ? 'Grabar mi respuesta' : 'Entregar tarea'}
        </h2>
        <p className="mt-0.5 text-sm text-pino-suave">
          {corregir
            ? `Sube tu ${oral ? 'nuevo audio' : 'archivo corregido'}; reemplaza al anterior y tu docente lo vuelve a revisar.`
            : reemplazar
            ? `El nuevo ${oral ? 'audio' : 'archivo'} reemplaza al anterior. Puedes cambiarlo mientras el plazo siga abierto y tu docente no lo haya calificado.`
            : oral
              ? 'Graba tu voz aquí mismo, escúchate y, si te gusta cómo quedó, envíala.'
              : 'Sube tu trabajo en PDF o Word, de hasta 2 MB.'}
        </p>
      </div>

      {error && <Aviso texto={error} />}

      {oral ? (
        <Grabadora onCambio={setArchivo} onError={setError} />
      ) : (
        <label
          htmlFor="archivoEntrega"
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors hover:border-verde hover:bg-menta/40 ${
            archivo ? 'border-verde bg-menta/40' : 'border-borde'
          }`}
          onDragOver={(ev) => ev.preventDefault()}
          onDrop={(ev) => {
            ev.preventDefault()
            elegir(ev.dataTransfer.files[0])
          }}
        >
          <FileUp size={26} className="text-verde" />
          {archivo ? (
            <>
              <span className="max-w-full truncate font-bold">{archivo.name}</span>
              <span className="text-sm text-pino-suave">{Math.max(1, Math.ceil(archivo.size / 1024))} KB · toca para cambiarlo</span>
            </>
          ) : (
            <>
              <span className="font-bold">Elige tu archivo</span>
              <span className="text-sm text-pino-suave">o arrástralo aquí · PDF, DOC o DOCX</span>
            </>
          )}
          <input
            id="archivoEntrega"
            type="file"
            accept=".pdf,.doc,.docx"
            className="sr-only"
            onChange={(ev) => elegir(ev.target.files?.[0])}
          />
        </label>
      )}

      <label htmlFor="comentario" className="block">
        <span className="mb-1.5 block text-sm font-bold">Comentario para tu docente (opcional)</span>
        <textarea
          id="comentario"
          rows={3}
          maxLength={250}
          value={comentario}
          onChange={(ev) => setComentario(ev.target.value)}
          className="w-full rounded-lg border border-borde bg-white px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
        />
        <span className="mt-1 block text-right text-xs text-pino-suave tabular-nums">{comentario.length}/250</span>
      </label>

      <div className="flex justify-end">
        <Boton type="submit" cargando={enviando} className="w-full sm:w-auto">
          {corregir ? 'Enviar corrección' : reemplazar ? 'Reemplazar entrega' : oral ? 'Enviar mi audio' : 'Entregar tarea'}
        </Boton>
      </div>
    </form>
  )
}

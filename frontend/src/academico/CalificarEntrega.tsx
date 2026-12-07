import { useState } from 'react'
import type { FormEvent } from 'react'
import { Download, RotateCcw, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { urlArchivo } from '../lib/descargar'
import Modal from '../components/Modal'
import Grabadora from '../components/Grabadora'
import { Aviso, Boton, Campo } from '../components/ui'
import { esAudio, nombreVisible } from './tareas'
import type { Tarea } from './tareas'

export interface EntregaDocente {
  idEntregaTarea: number
  fechaEntrega: string
  comentarioEstudiante: string
  archivo: string
  fechaRevision: string | null
  nota: number | null
  notaBase: number | null
  comentarioDocente: string | null
  audioDocente: string | null
  tarde: boolean
  devuelta: boolean
  fechaDevolucion: string | null
  criterios: { idCriterio: number; puntos: number }[]
}

interface Props {
  alumno: string
  tarea: Tarea
  entrega: EntregaDocente
  onCerrar: () => void
  onListo: (mensaje: string) => void
}

const redondear = (n: number) => Math.round(n * 10) / 10

// Calificar una entrega: nota (o puntos por criterio), comentario escrito y de voz.
// También permite devolverla para que el alumno la corrija.
export default function CalificarEntrega({ alumno, tarea, entrega, onCerrar, onListo }: Props) {
  const rubrica = tarea.rubrica ?? []
  const [puntos, setPuntos] = useState<Record<number, string>>(() =>
    Object.fromEntries(rubrica.map((c) => [c.idCriterio, String(entrega.criterios.find((p) => p.idCriterio === c.idCriterio)?.puntos ?? '')])),
  )
  const [nota, setNota] = useState(entrega.notaBase !== null ? String(entrega.notaBase) : entrega.nota !== null ? String(entrega.nota) : '')
  const [comentario, setComentario] = useState(entrega.comentarioDocente ?? '')
  const [audio, setAudio] = useState<File | null>(null)
  const [quitarAudio, setQuitarAudio] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState<'nota' | 'devolver' | null>(null)

  // La nota se calcula recién cuando están todos los criterios
  const completa = rubrica.every((c) => (puntos[c.idCriterio] ?? '') !== '')
  const base = rubrica.length
    ? completa
      ? redondear(rubrica.reduce((s, c) => s + (Number(puntos[c.idCriterio]) || 0), 0))
      : null
    : nota === ''
      ? null
      : Number(nota)
  const descuento = entrega.tarde ? tarea.descuentoTarde : 0
  const final = base === null ? null : redondear(Math.max(0, base - descuento))
  const audioActual = entrega.audioDocente && !quitarAudio ? entrega.audioDocente : null

  function formulario() {
    const datos = new FormData()
    datos.append('comentarioDocente', comentario)
    if (audio) datos.append('audio', audio)
    if (quitarAudio && !audio) datos.append('quitarAudio', 'true')
    return datos
  }

  async function calificar(e: FormEvent) {
    e.preventDefault()
    setError('')
    const datos = formulario()
    if (rubrica.length) {
      const falta = rubrica.find((c) => puntos[c.idCriterio] === '' || puntos[c.idCriterio] === undefined)
      if (falta) return setError(`Pon los puntos de "${falta.nombre}".`)
      const fuera = rubrica.find((c) => Number(puntos[c.idCriterio]) < 0 || Number(puntos[c.idCriterio]) > c.puntaje)
      if (fuera) return setError(`"${fuera.nombre}" va de 0 a ${fuera.puntaje} puntos.`)
      datos.append('criterios', JSON.stringify(rubrica.map((c) => ({ idCriterio: c.idCriterio, puntos: Number(puntos[c.idCriterio]) }))))
    } else {
      if (nota === '') return setError('Escribe la nota (0 a 20).')
      datos.append('nota', nota)
    }
    setEnviando('nota')
    try {
      const { data } = await api.put<{ mensaje: string }>(`/docente/entregas/${entrega.idEntregaTarea}/revision`, datos)
      onListo(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
      setEnviando(null)
    }
  }

  async function devolver() {
    setError('')
    if (!comentario.trim() && !audio && !audioActual) return setError('Para devolverla, escribe o graba qué debe corregir.')
    setEnviando('devolver')
    try {
      const { data } = await api.post<{ mensaje: string }>(`/docente/entregas/${entrega.idEntregaTarea}/devolver`, formulario())
      onListo(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
      setEnviando(null)
    }
  }

  return (
    <Modal titulo={`Calificar a ${alumno}`} abierto onCerrar={onCerrar} ancho="grande">
      <form onSubmit={calificar} className="space-y-5">
        {error && <Aviso texto={error} />}

        {/* La entrega */}
        <div className="space-y-2">
          {esAudio(entrega.archivo) ? (
            <audio controls preload="metadata" src={urlArchivo('entrega_tareas', entrega.archivo)} className="w-full" aria-label="Escuchar la entrega" />
          ) : (
            <a
              href={urlArchivo('entrega_tareas', entrega.archivo)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
            >
              <Download size={16} className="shrink-0" /> <span className="truncate">{nombreVisible(entrega.archivo)}</span>
            </a>
          )}
          {entrega.comentarioEstudiante && <p className="text-sm break-words text-pino-suave">"{entrega.comentarioEstudiante}"</p>}
          {entrega.tarde && (
            <p className="rounded-lg bg-orange-50 px-3 py-2 text-sm font-semibold text-orange-800">
              Entregó tarde{descuento > 0 ? `: se descuentan ${descuento} ${descuento === 1 ? 'punto' : 'puntos'} de la nota.` : ' (sin descuento).'}
            </p>
          )}
        </div>

        {/* Nota */}
        {rubrica.length ? (
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Rúbrica</legend>
            <ul className="divide-y divide-borde rounded-xl border border-borde">
              {rubrica.map((c) => (
                <li key={c.idCriterio} className="flex items-center gap-3 px-3.5 py-2.5">
                  <label htmlFor={`criterio-${c.idCriterio}`} className="min-w-0 flex-1">
                    <span className="block font-bold">{c.nombre}</span>
                    {c.descripcion && <span className="block text-sm text-pino-suave">{c.descripcion}</span>}
                  </label>
                  <input
                    id={`criterio-${c.idCriterio}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={c.puntaje}
                    step={0.5}
                    value={puntos[c.idCriterio] ?? ''}
                    onChange={(e) => setPuntos({ ...puntos, [c.idCriterio]: e.target.value })}
                    className="w-20 rounded-lg border border-borde px-2 py-2 text-right tabular-nums focus:border-verde focus:outline-none"
                  />
                  <span className="w-12 text-sm text-pino-suave tabular-nums">/ {c.puntaje}</span>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : (
          <Campo
            id="nota"
            etiqueta="Nota (0 a 20)"
            type="number"
            min={0}
            max={20}
            step="0.5"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            autoFocus
          />
        )}
        {final !== null && (
          <p className="flex items-baseline justify-between rounded-xl bg-menta px-4 py-3">
            <span className="font-bold text-verde-oscuro">Nota final</span>
            <span className="text-verde-oscuro tabular-nums">
              {descuento > 0 && base !== null && (
                <span className="mr-2 text-sm">
                  {base} − {descuento} ={' '}
                </span>
              )}
              <span className="text-2xl font-extrabold">{final}</span>
              <span className="text-sm"> / 20</span>
            </span>
          </p>
        )}

        {/* Comentarios */}
        <label htmlFor="comentarioDocente" className="block">
          <span className="mb-1.5 block text-sm font-bold">Comentario para el alumno (opcional)</span>
          <textarea
            id="comentarioDocente"
            rows={2}
            maxLength={250}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
          />
        </label>

        <div>
          <p className="mb-1.5 text-sm font-bold">Comentario de voz (opcional)</p>
          {audioActual && !audio ? (
            <div className="flex items-center gap-2">
              <audio controls preload="metadata" src={urlArchivo('comentarios_voz', audioActual)} className="min-w-0 flex-1" aria-label="Tu comentario de voz" />
              <button
                type="button"
                onClick={() => setQuitarAudio(true)}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-pino-suave hover:bg-niebla hover:text-error"
                aria-label="Quitar comentario de voz"
                title="Quitar y grabar otro"
              >
                <Trash2 size={17} />
              </button>
            </div>
          ) : (
            <Grabadora compacta texto="Graba tu corrección de pronunciación o tus indicaciones" onCambio={setAudio} onError={setError} />
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-borde pt-4 sm:flex-row sm:items-center">
          <Boton type="button" variante="secundario" onClick={devolver} cargando={enviando === 'devolver'} disabled={enviando !== null} className="sm:mr-auto">
            <RotateCcw size={16} /> Devolver para corregir
          </Boton>
          <Boton type="button" variante="secundario" onClick={onCerrar} disabled={enviando !== null}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={enviando === 'nota'} disabled={enviando !== null}>
            Guardar nota
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

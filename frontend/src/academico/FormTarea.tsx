import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { FileText, ListChecks, Mic, Paperclip, TimerOff } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { hoyEnLima } from '../lib/dinero'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import { esAudio, FORMATOS_AUDIO, nombreVisible } from './tareas'
import type { Tarea } from './tareas'
import EditorRubrica from './EditorRubrica'
import { nuevaClave, sumaRubrica } from './rubrica'
import type { FilaCriterio } from './rubrica'

interface Props {
  idLeccion: number
  tarea: Tarea | null // null = nueva
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

const RESPUESTAS = [
  { valor: 'ARCHIVO' as const, titulo: 'Sube un archivo', texto: 'PDF o Word, como siempre.', icono: FileText },
  { valor: 'AUDIO' as const, titulo: 'Graba su voz', texto: 'Tarea oral: graba un audio desde el celular o la PC.', icono: Mic },
]

// Crear o editar una tarea (tarea_create / tarea_edit de Laravel)
export default function FormTarea({ idLeccion, tarea, onCerrar, onGuardado }: Props) {
  const [f, setF] = useState({
    titulo: tarea?.titulo ?? '',
    descripcion: tarea?.descripcion ?? '',
    fechaInicio: tarea?.fechaInicio ?? hoyEnLima(),
    horaInicio: tarea?.horaInicio ?? '',
    fechaFin: tarea?.fechaFin ?? '',
    horaFin: tarea?.horaFin ?? '',
    respuesta: tarea?.respuesta ?? 'ARCHIVO',
  })
  // Entrega tardía: días extra y puntos que se descuentan
  const [tarde, setTarde] = useState({
    activa: (tarea?.diasTarde ?? 0) > 0,
    dias: String(tarea?.diasTarde || 2),
    descuento: String(tarea?.descuentoTarde ?? 2),
  })
  // Rúbrica: criterios que suman 20
  const [rubrica, setRubrica] = useState<{ activa: boolean; filas: FilaCriterio[] }>(() => ({
    activa: Boolean(tarea?.rubrica?.length),
    filas: tarea?.rubrica?.length
      ? tarea.rubrica.map((c) => ({ clave: nuevaClave(), nombre: c.nombre, puntaje: String(c.puntaje) }))
      : [
          { clave: nuevaClave(), nombre: '', puntaje: '10' },
          { clave: nuevaClave(), nombre: '', puntaje: '10' },
        ],
  }))
  const [archivo, setArchivo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  function elegir(a: File | undefined) {
    if (!a) return
    if (!/\.(pdf|docx?)$/i.test(a.name) && !esAudio(a.name)) return setError('El archivo debe ser PDF, Word o un audio (MP3, M4A, OGG, WAV).')
    if (a.size > 10 * 1024 * 1024) return setError('El archivo pesa más de 10 MB.')
    setError('')
    setArchivo(a)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (Boolean(f.fechaFin) !== Boolean(f.horaFin)) return setError('Escribe la fecha y la hora límite juntas, o deja ambas vacías.')
    const conTarde = tarde.activa && Boolean(f.fechaFin)
    if (conTarde && !(Number(tarde.dias) >= 1 && Number(tarde.dias) <= 30)) return setError('Las entregas tardías se aceptan de 1 a 30 días después.')
    if (conTarde && !(Number(tarde.descuento) >= 0 && Number(tarde.descuento) <= 20)) return setError('El descuento por tardanza va de 0 a 20 puntos.')
    if (rubrica.activa) {
      if (rubrica.filas.some((c) => !c.nombre.trim())) return setError('Escribe el nombre de cada criterio de la rúbrica.')
      if (rubrica.filas.some((c) => !(Number(c.puntaje) > 0))) return setError('Cada criterio de la rúbrica debe valer más de 0 puntos.')
      if (sumaRubrica(rubrica.filas) !== 20) return setError(`Los puntos de la rúbrica deben sumar 20 (ahora suman ${sumaRubrica(rubrica.filas)}).`)
    }
    setGuardando(true)
    const datos = new FormData()
    Object.entries(f).forEach(([k, v]) => datos.append(k, v))
    datos.append('diasTarde', conTarde ? tarde.dias : '0')
    datos.append('descuentoTarde', conTarde ? tarde.descuento || '0' : '0')
    datos.append(
      'rubrica',
      JSON.stringify(rubrica.activa ? rubrica.filas.map((c) => ({ nombre: c.nombre.trim(), puntaje: Number(c.puntaje) })) : []),
    )
    if (archivo) datos.append('archivo', archivo)
    try {
      if (tarea) await api.patch(`/docente/tareas/${tarea.idRecurso}`, datos)
      else await api.post(`/docente/lecciones/${idLeccion}/tareas`, datos)
      onGuardado(tarea ? 'Tarea actualizada.' : 'Tarea publicada. Tus alumnos ya pueden verla.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={tarea ? 'Editar tarea' : 'Nueva tarea'} abierto onCerrar={onCerrar} ancho="grande">
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <Campo id="titulo" etiqueta="Título" maxLength={91} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} autoFocus required />
        <label htmlFor="descripcion" className="block">
          <span className="mb-1.5 block text-sm font-bold">Indicaciones (opcional)</span>
          <textarea
            id="descripcion"
            rows={3}
            maxLength={250}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
          />
          <span className="mt-1 block text-right text-xs text-pino-suave">{f.descripcion.length}/250</span>
        </label>
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">¿Cómo responde el alumno?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {RESPUESTAS.map((r) => (
              <label
                key={r.valor}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  f.respuesta === r.valor ? 'border-verde bg-menta/50' : 'border-borde hover:bg-niebla/60'
                }`}
              >
                <input
                  type="radio"
                  name="respuesta"
                  value={r.valor}
                  checked={f.respuesta === r.valor}
                  onChange={() => setF({ ...f, respuesta: r.valor })}
                  className="mt-1 accent-verde"
                />
                <r.icono size={20} className="mt-0.5 shrink-0 text-verde-oscuro" />
                <span>
                  <span className="block font-bold">{r.titulo}</span>
                  <span className="block text-sm text-pino-suave">{r.texto}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="grid grid-cols-[1fr_7rem] gap-2">
            <legend className="mb-1.5 text-sm font-bold">Disponible desde</legend>
            <input type="date" aria-label="Fecha de inicio" value={f.fechaInicio} onChange={(e) => setF({ ...f, fechaInicio: e.target.value })} className="rounded-lg border border-borde px-3 py-2.5 focus:border-verde focus:outline-none" />
            <input type="time" aria-label="Hora de inicio" value={f.horaInicio} onChange={(e) => setF({ ...f, horaInicio: e.target.value })} className="rounded-lg border border-borde px-2 py-2.5 focus:border-verde focus:outline-none" />
          </fieldset>
          <fieldset className="grid grid-cols-[1fr_7rem] gap-2">
            <legend className="mb-1.5 text-sm font-bold">Fecha límite (opcional)</legend>
            <input type="date" aria-label="Fecha límite" value={f.fechaFin} onChange={(e) => setF({ ...f, fechaFin: e.target.value })} className="rounded-lg border border-borde px-3 py-2.5 focus:border-verde focus:outline-none" />
            <input type="time" aria-label="Hora límite" value={f.horaFin} onChange={(e) => setF({ ...f, horaFin: e.target.value })} className="rounded-lg border border-borde px-2 py-2.5 focus:border-verde focus:outline-none" />
          </fieldset>
        </div>

        {f.fechaFin && (
          <div className="rounded-xl border border-borde p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={tarde.activa} onChange={(e) => setTarde({ ...tarde, activa: e.target.checked })} className="mt-1 size-4 accent-verde" />
              <TimerOff size={19} className="mt-0.5 shrink-0 text-verde-oscuro" />
              <span>
                <span className="block font-bold">Aceptar entregas tardías</span>
                <span className="block text-sm text-pino-suave">Pasada la fecha límite el alumno aún puede entregar; queda marcada como "tarde".</span>
              </span>
            </label>
            {tarde.activa && (
              <div className="mt-3 grid gap-3 pl-7 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-bold">Días extra</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={tarde.dias}
                    onChange={(e) => setTarde({ ...tarde, dias: e.target.value })}
                    className="w-full rounded-lg border border-borde px-3 py-2 tabular-nums focus:border-verde focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-bold">Puntos que se descuentan</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    step={0.5}
                    value={tarde.descuento}
                    onChange={(e) => setTarde({ ...tarde, descuento: e.target.value })}
                    className="w-full rounded-lg border border-borde px-3 py-2 tabular-nums focus:border-verde focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl border border-borde p-3.5">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={rubrica.activa} onChange={(e) => setRubrica({ ...rubrica, activa: e.target.checked })} className="mt-1 size-4 accent-verde" />
            <ListChecks size={19} className="mt-0.5 shrink-0 text-verde-oscuro" />
            <span>
              <span className="block font-bold">Calificar con rúbrica</span>
              <span className="block text-sm text-pino-suave">Pones puntos por criterio y la nota se suma sola. El alumno ve la rúbrica antes de entregar.</span>
            </span>
          </label>
          {rubrica.activa && (
            <div className="mt-3 pl-7">
              <EditorRubrica filas={rubrica.filas} onCambio={(filas) => setRubrica({ ...rubrica, filas })} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Boton type="button" variante="secundario" onClick={() => input.current?.click()}>
            <Paperclip size={17} /> {archivo || tarea?.archivo ? 'Cambiar archivo' : 'Adjuntar archivo'}
          </Boton>
          <span className="min-w-0 truncate text-sm text-pino-suave">
            {archivo
              ? archivo.name
              : tarea?.archivo
                ? nombreVisible(tarea.archivo)
                : 'Opcional. PDF, Word o un audio para escuchar, hasta 10 MB.'}
          </span>
          <input
            ref={input}
            type="file"
            accept={['.pdf', '.doc', '.docx', ...FORMATOS_AUDIO].join(',')}
            className="hidden"
            onChange={(e) => {
              elegir(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            {tarea ? 'Guardar cambios' : 'Publicar tarea'}
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

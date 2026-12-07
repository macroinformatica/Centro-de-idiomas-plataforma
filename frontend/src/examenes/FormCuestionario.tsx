import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { api, mensajeDeError } from '../lib/api'
import { hoyEnLima } from '../lib/dinero'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'
import { NOMBRE_TIPO, TIPOS_EXAMEN } from './tipos'
import type { AjustesDocente } from './tipos'

interface Props {
  idLeccion: number
  cuestionario: AjustesDocente | null // null = nuevo
  onCerrar: () => void
  onGuardado: (c: AjustesDocente, mensaje: string) => void
}

// Crear o editar un examen (cuestionario_create / cuestionario_edit de Laravel)
export default function FormCuestionario({ idLeccion, cuestionario: c, onCerrar, onGuardado }: Props) {
  const [f, setF] = useState({
    titulo: c?.titulo ?? '',
    tipo: c?.tipo ?? '',
    descripcion: c?.descripcion ?? '',
    restringirFecha: c?.restringirFecha ?? false,
    fechaInicio: c?.fechaInicio ?? hoyEnLima(),
    horaInicio: c?.horaInicio ?? '08:00',
    fechaFin: c?.fechaFin ?? hoyEnLima(),
    horaFin: c?.horaFin ?? '23:59',
    minutos: String(c?.minutos ?? 30),
    intentos: String(c?.intentos ?? 1),
    porPagina: String(c?.porPagina ?? 5),
    revisarPreguntas: c?.revisarPreguntas ?? true,
    verResultados: c?.verResultados ?? false,
    aleatorio: c?.aleatorio ?? false,
  })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    const datos = { ...f, minutos: Number(f.minutos), intentos: Number(f.intentos), porPagina: Number(f.porPagina) }
    try {
      const { data } = c
        ? await api.patch<AjustesDocente>(`/docente/cuestionarios/${c.idCuestionario}`, datos)
        : await api.post<AjustesDocente>(`/docente/lecciones/${idLeccion}/cuestionarios`, datos)
      onGuardado(data, c ? 'Examen actualizado.' : 'Examen creado. Ahora agrega sus preguntas.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  const entrada = 'rounded-lg border border-borde px-3 py-2.5 focus:border-verde focus:outline-none'

  return (
    <Modal titulo={c ? 'Editar examen' : 'Nuevo examen'} abierto onCerrar={onCerrar} ancho="grande">
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <div className="grid gap-4 sm:grid-cols-[1fr_13rem]">
          <Campo id="titulo" etiqueta="Título" maxLength={100} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} autoFocus required />
          <Selector
            id="tipo"
            etiqueta="Tipo"
            value={f.tipo}
            onChange={(e) => setF({ ...f, tipo: e.target.value })}
            opciones={TIPOS_EXAMEN.map((t) => ({ valor: t, texto: NOMBRE_TIPO[t] }))}
            required
          />
        </div>
        <label htmlFor="descripcion" className="block">
          <span className="mb-1.5 block text-sm font-bold">Indicaciones (opcional)</span>
          <textarea
            id="descripcion"
            rows={2}
            maxLength={250}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <Campo id="minutos" etiqueta="Minutos" type="number" min={1} max={300} value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value })} required />
          <Campo id="intentos" etiqueta="Intentos" type="number" min={1} max={10} value={f.intentos} onChange={(e) => setF({ ...f, intentos: e.target.value })} required />
          <Campo id="porPagina" etiqueta="Preguntas por página" type="number" min={1} max={50} value={f.porPagina} onChange={(e) => setF({ ...f, porPagina: e.target.value })} required />
        </div>

        <div className="divide-y divide-borde rounded-xl border border-borde">
          <Interruptor
            activo={f.restringirFecha}
            onCambiar={(v) => setF({ ...f, restringirFecha: v })}
            titulo="Solo en un horario"
            ayuda="Si no lo activas, el examen está disponible siempre."
          >
            {f.restringirFecha && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <fieldset className="grid grid-cols-[1fr_6.5rem] gap-2">
                  <legend className="mb-1.5 text-sm font-bold">Desde</legend>
                  <input type="date" aria-label="Fecha de apertura" value={f.fechaInicio} onChange={(e) => setF({ ...f, fechaInicio: e.target.value })} className={entrada} required />
                  <input type="time" aria-label="Hora de apertura" value={f.horaInicio} onChange={(e) => setF({ ...f, horaInicio: e.target.value })} className={entrada} required />
                </fieldset>
                <fieldset className="grid grid-cols-[1fr_6.5rem] gap-2">
                  <legend className="mb-1.5 text-sm font-bold">Hasta</legend>
                  <input type="date" aria-label="Fecha de cierre" value={f.fechaFin} onChange={(e) => setF({ ...f, fechaFin: e.target.value })} className={entrada} required />
                  <input type="time" aria-label="Hora de cierre" value={f.horaFin} onChange={(e) => setF({ ...f, horaFin: e.target.value })} className={entrada} required />
                </fieldset>
              </div>
            )}
          </Interruptor>
          <Interruptor
            activo={f.revisarPreguntas}
            onCambiar={(v) => setF({ ...f, revisarPreguntas: v })}
            titulo="Puede volver a preguntas anteriores"
            ayuda="Si lo desactivas, solo avanza: no puede regresar a cambiar respuestas."
          />
          <Interruptor
            activo={f.verResultados}
            onCambiar={(v) => setF({ ...f, verResultados: v })}
            titulo="Mostrar respuestas correctas al terminar"
            ayuda="Siempre ve su nota y lo que marcó; esto además le muestra qué era lo correcto."
          />
          <Interruptor
            activo={f.aleatorio}
            onCambiar={(v) => setF({ ...f, aleatorio: v })}
            titulo="Preguntas en orden aleatorio"
            ayuda="Cada alumno las ve en distinto orden."
          />
        </div>

        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            {c ? 'Guardar cambios' : 'Crear examen'}
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

function Interruptor({
  activo,
  onCambiar,
  titulo,
  ayuda,
  children,
}: {
  activo: boolean
  onCambiar: (v: boolean) => void
  titulo: string
  ayuda: string
  children?: ReactNode
}) {
  return (
    <div className="px-4 py-3">
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{titulo}</span>
          <span className="block text-sm text-pino-suave">{ayuda}</span>
        </span>
        <input type="checkbox" role="switch" checked={activo} onChange={(e) => onCambiar(e.target.checked)} className="peer sr-only" />
        <span
          aria-hidden
          className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-borde transition-colors peer-checked:bg-verde peer-focus-visible:ring-3 peer-focus-visible:ring-verde/30 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
        />
      </label>
      {children}
    </div>
  )
}

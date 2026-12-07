import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import { NOMBRE_PREGUNTA, TIPOS_PREGUNTA } from './tipos'
import type { Pregunta, TipoPregunta } from './tipos'

interface Props {
  idCuestionario: number
  pregunta: Pregunta | null // null = nueva
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

type OpcionForm = { texto: string; correcta: boolean }
const VF: OpcionForm[] = [
  { texto: 'VERDADERO', correcta: true },
  { texto: 'FALSO', correcta: false },
]

// Crear o editar una pregunta con sus opciones (preguntas / pregunta_edit de Laravel)
export default function FormPregunta({ idCuestionario, pregunta, onCerrar, onGuardado }: Props) {
  const [tipo, setTipo] = useState<TipoPregunta>((pregunta?.tipo as TipoPregunta) ?? 'ÚNICA RESPUESTA')
  const [enunciado, setEnunciado] = useState(pregunta?.enunciado ?? '')
  const [puntaje, setPuntaje] = useState(String(pregunta?.puntaje ?? 1))
  const [opciones, setOpciones] = useState<OpcionForm[]>(
    pregunta
      ? pregunta.opciones.map((o) => ({ texto: o.texto, correcta: Boolean(o.correcta) }))
      : [
          { texto: '', correcta: true },
          { texto: '', correcta: false },
          { texto: '', correcta: false },
        ],
  )
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const vf = tipo === 'VERDADERO O FALSO'
  const multiple = tipo === 'OPCION MÚLTIPLE'
  const lista = vf ? (opciones.length === 2 && opciones[0].texto === 'VERDADERO' ? opciones : VF) : opciones

  function cambiarTipo(nuevo: TipoPregunta) {
    setTipo(nuevo)
    if (nuevo === 'VERDADERO O FALSO') setOpciones(VF)
    else if (vf) setOpciones([{ texto: '', correcta: true }, { texto: '', correcta: false }, { texto: '', correcta: false }])
    else if (nuevo !== 'OPCION MÚLTIPLE') {
      // De varias respuestas a una: deja solo la primera correcta
      const primera = opciones.findIndex((o) => o.correcta)
      setOpciones(opciones.map((o, i) => ({ ...o, correcta: i === primera })))
    }
  }

  function marcar(i: number) {
    setOpciones(lista.map((o, j) => ({ ...o, correcta: multiple ? (j === i ? !o.correcta : o.correcta) : j === i })))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!lista.some((o) => o.correcta)) return setError('Marca cuál es la respuesta correcta.')
    setGuardando(true)
    const datos = { enunciado, tipo, puntaje: Number(puntaje), opciones: lista }
    try {
      if (pregunta) await api.put(`/docente/preguntas/${pregunta.idPregunta}`, datos)
      else await api.post(`/docente/cuestionarios/${idCuestionario}/preguntas`, datos)
      onGuardado(pregunta ? 'Pregunta actualizada.' : 'Pregunta agregada.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={pregunta ? 'Editar pregunta' : 'Nueva pregunta'} abierto onCerrar={onCerrar} ancho="grande">
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}

        <div role="radiogroup" aria-label="Tipo de pregunta" className="grid grid-cols-3 gap-1 rounded-xl bg-niebla p-1">
          {TIPOS_PREGUNTA.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipo === t}
              onClick={() => cambiarTipo(t)}
              className={`rounded-lg px-2 py-2 text-sm font-bold ${tipo === t ? 'bg-white text-pino shadow-sm' : 'text-pino-suave hover:text-pino'}`}
            >
              {NOMBRE_PREGUNTA[t]}
            </button>
          ))}
        </div>

        <label htmlFor="enunciado" className="block">
          <span className="mb-1.5 block text-sm font-bold">Pregunta</span>
          <textarea
            id="enunciado"
            rows={3}
            maxLength={5000}
            value={enunciado}
            onChange={(e) => setEnunciado(e.target.value)}
            autoFocus
            required
            className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
          />
        </label>

        <div className="w-32">
          <Campo id="puntaje" etiqueta="Puntaje" type="number" min={1} max={100} value={puntaje} onChange={(e) => setPuntaje(e.target.value)} required />
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-bold">
            Opciones <span className="font-normal text-pino-suave">· marca {multiple ? 'todas las correctas' : 'la correcta'}</span>
          </legend>
          <ul className="space-y-2">
            {lista.map((o, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name="correcta"
                  checked={o.correcta}
                  onChange={() => marcar(i)}
                  aria-label={`Opción ${i + 1} es correcta`}
                  className="size-5 shrink-0 accent-verde"
                />
                <input
                  value={o.texto}
                  onChange={(e) => setOpciones(lista.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))}
                  readOnly={vf}
                  required
                  maxLength={250}
                  placeholder={`Opción ${i + 1}`}
                  aria-label={`Texto de la opción ${i + 1}`}
                  className={`min-w-0 flex-1 rounded-lg border px-3 py-2 focus:border-verde focus:outline-none ${
                    o.correcta ? 'border-verde bg-menta/40' : 'border-borde'
                  } ${vf ? 'font-bold' : ''}`}
                />
                {!vf && (
                  <button
                    type="button"
                    onClick={() => setOpciones(lista.filter((_, j) => j !== i))}
                    disabled={lista.length <= 2}
                    className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error disabled:opacity-30"
                    aria-label={`Quitar opción ${i + 1}`}
                  >
                    <X size={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!vf && lista.length < 10 && (
            <button
              type="button"
              onClick={() => setOpciones([...lista, { texto: '', correcta: false }])}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-verde-oscuro hover:bg-menta"
            >
              <Plus size={16} /> Agregar opción
            </button>
          )}
        </fieldset>

        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            {pregunta ? 'Guardar cambios' : 'Agregar pregunta'}
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

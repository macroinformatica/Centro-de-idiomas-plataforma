import { Check, Circle, CircleCheck, Square, SquareCheck, X } from 'lucide-react'
import { NOMBRE_PREGUNTA, puntos } from './tipos'
import type { Pregunta } from './tipos'

// Una pregunta ya respondida: lo que marcó el alumno y, si se conoce, cuál era la correcta
export default function PreguntaResuelta({ numero, p }: { numero: number; p: Pregunta }) {
  const marcadas = new Set(p.marcadas ?? [])
  const multiple = p.tipo === 'OPCION MÚLTIPLE'
  const conCorreccion = p.opciones.some((o) => o.correcta !== undefined)

  return (
    <li className="rounded-xl border border-borde bg-white p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-niebla text-sm font-extrabold">{numero}</span>
        <div className="min-w-0 flex-1">
          <p className="font-bold break-words whitespace-pre-line">{p.enunciado}</p>
          <p className="mt-0.5 text-sm text-pino-suave">
            {NOMBRE_PREGUNTA[p.tipo] ?? p.tipo} · {puntos(p.puntaje)} {p.puntaje === 1 ? 'punto' : 'puntos'}
          </p>
          {p.bien !== undefined && (
            <span
              className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold ${
                p.bien ? 'bg-menta text-verde-oscuro' : 'bg-error/10 text-error'
              }`}
            >
              {p.bien ? <Check size={15} /> : <X size={15} />} {p.bien ? 'Correcta' : 'Incorrecta'}
            </span>
          )}
        </div>
      </div>

      <ul className="mt-3 space-y-1.5 sm:pl-10">
        {p.opciones.map((o) => {
          const elegida = marcadas.has(o.idRespuesta)
          const Icono = multiple ? (elegida ? SquareCheck : Square) : elegida ? CircleCheck : Circle
          let clase = 'border-borde'
          if (conCorreccion && o.correcta) clase = 'border-verde bg-menta/60'
          else if (conCorreccion && elegida) clase = 'border-error/40 bg-error/5'
          else if (elegida) clase = 'border-pino/30 bg-niebla'
          return (
            <li key={o.idRespuesta} className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${clase}`}>
              <Icono size={18} className={elegida ? 'shrink-0 text-pino' : 'shrink-0 text-pino-suave/50'} />
              <span className="min-w-0 flex-1 break-words">{o.texto}</span>
              {conCorreccion && o.correcta && <span className="shrink-0 text-xs font-bold text-verde-oscuro">Correcta</span>}
            </li>
          )
        })}
      </ul>
      {(p.marcadas?.length ?? 0) === 0 && <p className="mt-2 text-sm text-pino-suave sm:pl-10">Sin responder</p>}
    </li>
  )
}

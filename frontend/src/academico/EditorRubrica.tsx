import { Check, Plus, X } from 'lucide-react'
import { nuevaClave, sumaRubrica } from './rubrica'
import type { FilaCriterio } from './rubrica'

// Rúbricas listas para usar (cada una suma 20)
const MODELOS = [
  { nombre: 'Oral', criterios: [['Pronunciación', 5], ['Fluidez', 5], ['Gramática', 5], ['Vocabulario', 5]] },
  { nombre: 'Escrita', criterios: [['Contenido', 6], ['Gramática', 5], ['Vocabulario', 5], ['Ortografía', 4]] },
] as const

// Editor de criterios: nombre y puntaje de cada uno; la suma debe dar 20
export default function EditorRubrica({ filas, onCambio }: { filas: FilaCriterio[]; onCambio: (f: FilaCriterio[]) => void }) {
  const suma = sumaRubrica(filas)
  const cambiar = (clave: number, c: Partial<FilaCriterio>) => onCambio(filas.map((f) => (f.clave === clave ? { ...f, ...c } : f)))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-pino-suave">Usar modelo:</span>
        {MODELOS.map((m) => (
          <button
            key={m.nombre}
            type="button"
            onClick={() => onCambio(m.criterios.map(([nombre, puntaje]) => ({ clave: nuevaClave(), nombre, puntaje: String(puntaje) })))}
            className="rounded-full border border-borde bg-white px-3 py-1 font-bold hover:bg-niebla"
          >
            {m.nombre}
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {filas.map((f, i) => (
          <li key={f.clave} className="flex items-center gap-2">
            <input
              aria-label={`Criterio ${i + 1}`}
              placeholder={`Criterio ${i + 1}, ej. Pronunciación`}
              maxLength={80}
              value={f.nombre}
              onChange={(e) => cambiar(f.clave, { nombre: e.target.value })}
              className="min-w-0 flex-1 rounded-lg border border-borde px-3 py-2 focus:border-verde focus:outline-none"
            />
            <input
              aria-label={`Puntos de ${f.nombre || `criterio ${i + 1}`}`}
              type="number"
              inputMode="decimal"
              min={0.5}
              max={20}
              step={0.5}
              value={f.puntaje}
              onChange={(e) => cambiar(f.clave, { puntaje: e.target.value })}
              className="w-20 rounded-lg border border-borde px-2 py-2 text-right tabular-nums focus:border-verde focus:outline-none"
            />
            <span className="w-6 text-sm text-pino-suave">pts</span>
            <button
              type="button"
              onClick={() => onCambio(filas.filter((x) => x.clave !== f.clave))}
              disabled={filas.length <= 2}
              className="grid size-8 place-items-center rounded-lg text-pino-suave hover:bg-niebla hover:text-error disabled:opacity-30"
              aria-label={`Quitar ${f.nombre || `criterio ${i + 1}`}`}
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onCambio([...filas, { clave: nuevaClave(), nombre: '', puntaje: '' }])}
          disabled={filas.length >= 10}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-verde-oscuro hover:bg-menta disabled:opacity-40"
        >
          <Plus size={16} /> Agregar criterio
        </button>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${
            suma === 20 ? 'bg-menta text-verde-oscuro' : 'bg-orange-100 text-orange-800'
          }`}
          aria-live="polite"
        >
          {suma === 20 && <Check size={15} />} Suma {suma} de 20
        </span>
      </div>
    </div>
  )
}

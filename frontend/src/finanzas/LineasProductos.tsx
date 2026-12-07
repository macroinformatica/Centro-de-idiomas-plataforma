import { Trash2 } from 'lucide-react'
import { formatoSoles } from '../lib/dinero'
import { calcularLinea, totalDeLineas } from './lineas'
import type { Linea } from './lineas'
import type { Catalogos } from './tipos'

interface Props {
  catalogos: Catalogos
  lineas: Linea[]
  onCambiar: (lineas: Linea[]) => void
}

// Tabla para elegir productos, cantidad y descuento
export default function LineasProductos({ catalogos, lineas, onCambiar }: Props) {
  const disponibles = catalogos.productos.filter((p) => !lineas.some((l) => l.idProducto === p.idProducto))
  const total = totalDeLineas(lineas, catalogos)

  function agregar(idProducto: number) {
    if (!idProducto) return
    onCambiar([...lineas, { idProducto, cantidad: 1, porcenDescuento: 0 }])
  }

  function cambiar(i: number, cambio: Partial<Linea>) {
    onCambiar(lineas.map((l, j) => (j === i ? { ...l, ...cambio } : l)))
  }

  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Agregar producto</span>
        <select
          value=""
          onChange={(e) => agregar(Number(e.target.value))}
          disabled={disponibles.length === 0}
          className="w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15 disabled:opacity-60"
        >
          <option value="">{disponibles.length ? 'Elegir producto' : 'Ya agregaste todos los productos'}</option>
          {disponibles.map((p) => (
            <option key={p.idProducto} value={p.idProducto}>
              {p.nombreProducto} ({formatoSoles(p.precio)})
            </option>
          ))}
        </select>
      </label>

      {lineas.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-borde px-4 py-6 text-center text-sm text-pino-suave">
          Aún no agregaste productos.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-borde rounded-xl border border-borde">
          {lineas.map((l, i) => {
            const producto = catalogos.productos.find((p) => p.idProducto === l.idProducto)
            const { descontado, total: totalLinea } = calcularLinea(producto?.precio ?? 0, l)
            return (
              <li key={l.idProducto} className="grid gap-3 p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-bold">{producto?.nombreProducto}</p>
                  <p className="text-sm text-pino-suave">{formatoSoles(producto?.precio ?? 0)} c/u</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm text-pino-suave" htmlFor={`cant-${l.idProducto}`}>
                    Cant.
                  </label>
                  <input
                    id={`cant-${l.idProducto}`}
                    type="number"
                    min={1}
                    max={999}
                    value={l.cantidad}
                    onChange={(e) => cambiar(i, { cantidad: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
                    className="w-16 rounded-lg border border-borde px-2 py-1.5 text-center focus:border-verde focus:outline-none"
                  />
                </div>
                <select
                  aria-label={`Descuento para ${producto?.nombreProducto}`}
                  value={l.porcenDescuento}
                  onChange={(e) => cambiar(i, { porcenDescuento: Number(e.target.value) })}
                  className="rounded-lg border border-borde bg-white px-2 py-1.5 text-sm focus:border-verde focus:outline-none"
                >
                  <option value={0}>Sin descuento</option>
                  {catalogos.descuentos.map((d) => (
                    <option key={d.idTipoDescuento} value={d.valorPorcentaje}>
                      {d.nombreTP}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatoSoles(totalLinea)}</p>
                    {descontado > 0 && (
                      <p className="text-xs text-verde-oscuro tabular-nums">−{formatoSoles(descontado)}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onCambiar(lineas.filter((_, j) => j !== i))}
                    className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                    aria-label={`Quitar ${producto?.nombreProducto}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            )
          })}
          <li className="flex items-center justify-between bg-niebla px-3 py-3">
            <span className="font-bold">Total</span>
            <span className="text-lg font-extrabold tabular-nums">{formatoSoles(total)}</span>
          </li>
        </ul>
      )}
    </div>
  )
}

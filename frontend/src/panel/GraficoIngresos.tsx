import { useState } from 'react'
import { formatoSoles } from '../lib/dinero'

interface Mes {
  mes: string
  etiqueta: string
  total: number
}

// Escala limpia para el eje: 0, 500, 1000… (o 0, 1K, 2K…)
function marcas(maximo: number) {
  if (maximo <= 0) return [0, 100]
  const bruto = maximo / 4
  const potencia = 10 ** Math.floor(Math.log10(bruto))
  const paso = [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p >= bruto) ?? 10 * potencia
  const tope = Math.ceil(maximo / paso) * paso
  return Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso)
}

const corto = (n: number) => (n >= 1000 ? `${Number((n / 1000).toFixed(1))}K` : String(n))

// Columnas de ingresos por mes: una sola serie, color verde de la marca.
// El mes actual lleva su valor escrito; los demás se ven al pasar el mouse o tocar.
export default function GraficoIngresos({ meses }: { meses: Mes[] }) {
  const [activo, setActivo] = useState<number | null>(null)
  const ejes = marcas(Math.max(...meses.map((m) => m.total)))
  const tope = ejes.at(-1)!
  const alto = 180
  const ultimo = meses.length - 1

  return (
    <figure>
      <div className="relative flex gap-2">
        {/* eje Y */}
        <div className="relative w-9 shrink-0 text-right text-xs text-pino-suave tabular-nums" style={{ height: alto }} aria-hidden>
          {ejes.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: alto - (v / tope) * alto }}>
              {corto(v)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          {/* rejilla */}
          {ejes.map((v) => (
            <div key={v} className="absolute inset-x-0 h-px bg-borde/70" style={{ top: alto - (v / tope) * alto }} aria-hidden />
          ))}
          <div className="relative flex items-end" style={{ height: alto }}>
            {meses.map((m, i) => {
              const h = m.total > 0 ? Math.max(3, (m.total / tope) * alto) : 0
              const mostrar = activo === i || (activo === null && i === ultimo)
              return (
                <button
                  key={m.mes}
                  type="button"
                  className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
                  onMouseEnter={() => setActivo(i)}
                  onMouseLeave={() => setActivo(null)}
                  onFocus={() => setActivo(i)}
                  onBlur={() => setActivo(null)}
                  onClick={() => setActivo(activo === i ? null : i)}
                  aria-label={`${m.etiqueta}: ${formatoSoles(m.total)}`}
                >
                  {mostrar && (
                    <span
                      className={`absolute z-10 -translate-y-1.5 rounded-md px-1.5 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums ${
                        activo === i ? 'bg-pino text-white' : 'text-pino'
                      }`}
                      style={{ bottom: h }}
                    >
                      {formatoSoles(m.total)}
                    </span>
                  )}
                  <span
                    className={`w-full max-w-6 rounded-t-[4px] transition-opacity ${activo !== null && activo !== i ? 'opacity-45' : ''} ${
                      i === ultimo ? 'bg-verde' : 'bg-verde/70'
                    } group-focus-visible:ring-2 group-focus-visible:ring-pino`}
                    style={{ height: h }}
                  />
                </button>
              )
            })}
          </div>
          <div className="flex border-t border-pino-suave/30 pt-1.5" aria-hidden>
            {meses.map((m, i) => (
              <span key={m.mes} className={`flex-1 text-center text-xs ${i === ultimo ? 'font-bold text-pino' : 'text-pino-suave'}`}>
                {m.etiqueta}
              </span>
            ))}
          </div>
        </div>
      </div>
      {/* la misma información como tabla, para lectores de pantalla */}
      <table className="sr-only">
        <caption>Ingresos por mes</caption>
        <tbody>
          {meses.map((m) => (
            <tr key={m.mes}>
              <th scope="row">{m.etiqueta}</th>
              <td>{formatoSoles(m.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

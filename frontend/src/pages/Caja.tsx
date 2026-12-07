import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { FileSpreadsheet, LoaderCircle, Printer } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { abrirPdf, descargarArchivo } from '../lib/descargar'
import { formatoFecha, formatoSoles, hoyEnLima } from '../lib/dinero'
import { Aviso, Boton } from '../components/ui'

interface Fila {
  idPago: number
  idCredito: number
  fecha: string
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string } | null
  curso: string | null
  concepto: string
  formaPago: string
  comprobante: string | null
  monto: number
  anulado: boolean
}

interface Caja {
  desde: string
  hasta: string
  total: number
  cantidad: number
  anulados: { total: number; cantidad: number }
  porFormaPago: { nombre: string; cantidad: number; total: number }[]
  filas: Fila[]
}

const desplazar = (iso: string, dias: number) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10)
}

// Administrador → Cierre de caja: lo cobrado en un día o rango, por forma de pago
export default function Caja() {
  const [hoy] = useState(hoyEnLima)
  const [rango, setRango] = useState({ desde: hoy, hasta: hoy })
  const [datos, setDatos] = useState<Caja | null>(null)
  const [error, setError] = useState('')
  const [bajando, setBajando] = useState(false)

  useEffect(() => {
    if (!rango.desde || !rango.hasta) return
    let activo = true
    api
      .get<Caja>('/caja', { params: rango })
      .then(({ data }) => {
        if (!activo) return
        setError('')
        setDatos(data)
      })
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [rango])

  const atajos = [
    { texto: 'Hoy', desde: hoy, hasta: hoy },
    { texto: 'Ayer', desde: desplazar(hoy, -1), hasta: desplazar(hoy, -1) },
    { texto: 'Este mes', desde: `${hoy.slice(0, 7)}-01`, hasta: hoy },
  ]

  async function excel() {
    setBajando(true)
    try {
      await descargarArchivo('/caja/excel', rango, 'caja.xlsx')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setBajando(false)
    }
  }

  const titulo = datos && (datos.desde === datos.hasta ? formatoFecha(datos.desde) : `${formatoFecha(datos.desde)} al ${formatoFecha(datos.hasta)}`)

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Cierre de caja</h1>
          <p className="mt-1 text-pino-suave">Lo cobrado en el día o en un rango de fechas, por forma de pago.</p>
        </div>
        <Boton variante="secundario" onClick={excel} cargando={bajando} disabled={!datos} className="self-start sm:self-auto">
          <FileSpreadsheet size={18} /> Descargar Excel
        </Boton>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-borde bg-white p-4">
        <div className="flex gap-1">
          {atajos.map((a) => {
            const activo = rango.desde === a.desde && rango.hasta === a.hasta
            return (
              <button
                key={a.texto}
                onClick={() => setRango({ desde: a.desde, hasta: a.hasta })}
                className={`rounded-lg px-3 py-2 text-sm font-bold ${activo ? 'bg-pino text-white' : 'bg-niebla text-pino-suave hover:text-pino'}`}
              >
                {a.texto}
              </button>
            )
          })}
        </div>
        <label className="text-sm font-bold">
          Desde
          <input
            type="date"
            value={rango.desde}
            max={rango.hasta}
            onChange={(e) => setRango({ ...rango, desde: e.target.value })}
            className="mt-1 block rounded-lg border border-borde px-3 py-2 font-normal focus:border-verde focus:outline-none"
          />
        </label>
        <label className="text-sm font-bold">
          Hasta
          <input
            type="date"
            value={rango.hasta}
            min={rango.desde}
            onChange={(e) => setRango({ ...rango, hasta: e.target.value })}
            className="mt-1 block rounded-lg border border-borde px-3 py-2 font-normal focus:border-verde focus:outline-none"
          />
        </label>
      </div>

      {error && (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      )}

      {!datos ? (
        !error && (
          <div className="grid place-items-center py-20 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-[1.3fr_2fr]">
            <div className="rounded-xl bg-pino p-5 text-white">
              <p className="text-sm font-semibold text-white/70">Total cobrado · {titulo}</p>
              <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{formatoSoles(datos.total)}</p>
              <p className="mt-1 text-sm text-white/80">
                {datos.cantidad} {datos.cantidad === 1 ? 'cobro' : 'cobros'}
                {datos.anulados.cantidad > 0 &&
                  ` · ${datos.anulados.cantidad} ${datos.anulados.cantidad === 1 ? 'anulado' : 'anulados'} (${formatoSoles(datos.anulados.total)}, no suman)`}
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {datos.porFormaPago.length === 0 ? (
                <li className="col-span-full grid place-items-center rounded-xl border border-dashed border-borde bg-white p-4 text-sm text-pino-suave">
                  Sin cobros en estas fechas.
                </li>
              ) : (
                datos.porFormaPago.map((f) => (
                  <li key={f.nombre} className="rounded-xl border border-borde bg-white px-4 py-3">
                    <p className="truncate text-sm font-semibold text-pino-suave">{f.nombre}</p>
                    <p className="text-xl font-extrabold tabular-nums">{formatoSoles(f.total)}</p>
                    <p className="text-xs text-pino-suave">
                      {f.cantidad} {f.cantidad === 1 ? 'cobro' : 'cobros'}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </div>

          {datos.filas.length > 0 && (
            <div className="mt-5 overflow-hidden rounded-xl border border-borde bg-white">
              <table className="w-full text-left">
                <thead className="hidden md:table-header-group">
                  <tr className="text-sm text-pino-suave">
                    <th className="px-4 py-3 font-semibold">Fecha</th>
                    <th className="px-4 py-3 font-semibold">Alumno y concepto</th>
                    <th className="px-4 py-3 font-semibold">Forma de pago</th>
                    <th className="px-4 py-3 font-semibold">Comprobante</th>
                    <th className="px-4 py-3 text-right font-semibold">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde md:border-t md:border-borde">
                  {datos.filas.map((f) => (
                    <tr key={f.idPago} className={`grid grid-cols-[1fr_auto] gap-x-3 px-4 py-3 md:table-row md:p-0 ${f.anulado ? 'text-pino-suave/70' : ''}`}>
                      <td className="order-2 text-sm text-pino-suave tabular-nums md:px-4 md:py-3 md:text-base md:text-pino">{formatoFecha(f.fecha)}</td>
                      <td className="order-1 min-w-0 md:px-4 md:py-3">
                        <Link to={`/creditos/${f.idCredito}`} className={`block truncate font-bold hover:underline ${f.anulado ? 'line-through' : ''}`}>
                          {f.estudiante?.nomEst}
                        </Link>
                        <p className="truncate text-sm text-pino-suave">{f.concepto}</p>
                      </td>
                      <td className="order-3 text-sm md:px-4 md:py-3 md:text-base">
                        {f.formaPago}
                        {f.anulado && <span className="ml-2 rounded-full bg-error/10 px-2 py-0.5 text-xs font-bold text-error">Anulado</span>}
                      </td>
                      <td className="order-5 col-span-2 text-sm text-pino-suave md:col-auto md:px-4 md:py-3">{f.comprobante ?? 'Sin comprobante'}</td>
                      <td
                        className="order-4 text-right font-extrabold tabular-nums md:px-4 md:py-3"
                      >
                        <span className="inline-flex items-center gap-1">
                          <span className={f.anulado ? 'line-through' : ''}>{formatoSoles(f.monto)}</span>
                          <button
                            onClick={() => abrirPdf(`/pagos/${f.idPago}/comprobante.pdf`, { formato: 'ticket' }).catch((err) => setError(mensajeDeError(err)))}
                            className="rounded-md p-1 text-pino-suave no-underline hover:bg-menta hover:text-verde-oscuro"
                            aria-label={`Imprimir ticket del pago de ${f.estudiante?.nomEst}`}
                            title="Imprimir ticket"
                          >
                            <Printer size={16} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

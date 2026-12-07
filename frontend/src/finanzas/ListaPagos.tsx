import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { Ban, FileText, Printer, Receipt } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { formatoFecha, formatoSoles } from '../lib/dinero'
import { abrirPdf } from '../lib/descargar'
import { useAuth } from '../lib/auth'
import { tieneCargo } from '../lib/permisos'

import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import type { Pago } from './tipos'

interface Props {
  pagos: Pago[]
  onAnulado: (mensaje: string) => void
}

// Lista de pagos con su comprobante y la opción de anular
export default function ListaPagos({ pagos, onAnulado }: Props) {
  // Anular pagos queda solo para el cargo Administrador
  const puedeAnular = tieneCargo(useAuth().usuario, 'ADMINISTRADOR')
  const [porAnular, setPorAnular] = useState<Pago | null>(null)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [anulando, setAnulando] = useState(false)
  const cerrar = useCallback(() => setPorAnular(null), [])
  const [errorPdf, setErrorPdf] = useState('')

  function imprimir(idPago: number, formato: 'ticket' | 'a4') {
    setErrorPdf('')
    abrirPdf(`/pagos/${idPago}/comprobante.pdf`, { formato }).catch((err) => setErrorPdf(mensajeDeError(err)))
  }

  async function anular(e: FormEvent) {
    e.preventDefault()
    if (!porAnular) return
    setAnulando(true)
    setError('')
    try {
      const { data } = await api.post<{ mensaje: string }>(`/pagos/${porAnular.idPago}/anular`, { motivo })
      setPorAnular(null)
      onAnulado(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setAnulando(false)
    }
  }

  if (pagos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-10 text-center text-pino-suave">
        Todavía no hay pagos registrados.
      </p>
    )
  }

  return (
    <>
      {errorPdf && (
        <div className="mb-3">
          <Aviso texto={errorPdf} />
        </div>
      )}
      <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
        {pagos.map((p) => (
          <li key={p.idPago} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${p.anulado ? 'bg-niebla/60' : ''}`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-lg font-extrabold tabular-nums ${p.anulado ? 'text-pino-suave line-through' : ''}`}>
                  {formatoSoles(p.valorPago)}
                </span>
                {p.anulado && (
                  <span className="rounded-full bg-error/10 px-2.5 py-0.5 text-[13px] font-bold text-error">Anulado</span>
                )}
              </div>
              <p className="text-sm text-pino-suave">
                {formatoFecha(p.fechaPago)}
                {p.formaPago && `, ${p.formaPago.toLowerCase()}`}
                {p.comprobante ? `. ${p.comprobante.tipo} ${p.comprobante.numero}` : '. Sin comprobante'}
                {p.notaCredito && `. Nota de crédito ${p.notaCredito.numero}`}
              </p>
              {p.detallePago && <p className="mt-0.5 text-sm break-words text-pino-suave/80">{p.detallePago}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex overflow-hidden rounded-lg border border-borde text-sm font-bold">
                <button
                  onClick={() => imprimir(p.idPago, 'ticket')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-niebla"
                  title={p.comprobante ? 'Imprimir en ticket de 80 mm' : 'Recibo interno en ticket de 80 mm'}
                >
                  <Printer size={15} /> Ticket
                </button>
                <button
                  onClick={() => imprimir(p.idPago, 'a4')}
                  className="border-l border-borde px-3 py-1.5 hover:bg-niebla"
                  title="Imprimir en hoja A4"
                >
                  A4
                </button>
              </span>
              {p.comprobante?.pdf && (
                <a
                  href={p.comprobante.pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 text-sm font-bold hover:bg-niebla"
                >
                  <Receipt size={15} /> SUNAT
                </a>
              )}
              {p.notaCredito?.pdf && (
                <a
                  href={p.notaCredito.pdf}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 text-sm font-bold hover:bg-niebla"
                >
                  <FileText size={15} /> Nota
                </a>
              )}
              {!p.anulado && puedeAnular && (
                <button
                  onClick={() => {
                    setMotivo('')
                    setError('')
                    setPorAnular(p)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold text-pino-suave hover:bg-error/10 hover:text-error"
                >
                  <Ban size={15} /> Anular
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal titulo="Anular pago" abierto={!!porAnular} onCerrar={cerrar}>
        <form onSubmit={anular} className="space-y-5">
          {error && <Aviso texto={error} />}
          <p className="text-pino-suave">
            Se anulará el pago de <strong className="text-pino">{formatoSoles(porAnular?.valorPago ?? 0)}</strong> del{' '}
            {formatoFecha(porAnular?.fechaPago ?? '')} y el monto volverá al saldo pendiente.
          </p>
          {porAnular?.comprobante && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Tiene {porAnular.comprobante.tipo.toLowerCase()} {porAnular.comprobante.numero}: se emitirá una nota de
              crédito en SUNAT.
            </p>
          )}
          <Campo
            id="motivo"
            etiqueta="Motivo"
            placeholder="Ej. Monto registrado por error"
            maxLength={250}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" variante="peligro" cargando={anulando}>
              Anular pago
            </Boton>
          </div>
        </form>
      </Modal>
    </>
  )
}

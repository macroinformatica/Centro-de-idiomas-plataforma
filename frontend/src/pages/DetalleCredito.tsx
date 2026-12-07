import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ChevronLeft, HandCoins, LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { formatoFecha, formatoSoles, hoyEnLima } from '../lib/dinero'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'
import { useCatalogos } from '../finanzas/catalogos'
import CamposComprobante from '../finanzas/CamposComprobante'
import ListaPagos from '../finanzas/ListaPagos'
import { EstadoDeCredito, EstadoDeCuota } from '../finanzas/Estado'
import type { DetalleCredito as Detalle } from '../finanzas/tipos'

type Observacion = Detalle['observaciones'][number]

// Detalle de un crédito: cronograma, pagos y observaciones (show_pago de Laravel)
export default function DetalleCredito() {
  const { id } = useParams()
  const { state } = useLocation() as { state: { creado?: boolean } | null }
  const [credito, setCredito] = useState<Detalle | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState(state?.creado ? 'Crédito creado.' : '')
  const [pagoAbierto, setPagoAbierto] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Detalle>(`/creditos/${id}`)
      setCredito(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [id])

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/creditos/${id}`)
      .then(({ data }) => activo && setCredito(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [id])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 4000)
    return () => clearTimeout(t)
  }, [exito])

  if (error && !credito) return <Aviso texto={error} />
  if (!credito) {
    return (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const { matricula } = credito
  const titulo = credito.tipo === 'CONTADO' ? 'Pago al contado' : `Crédito N° ${credito.idCredito}`

  return (
    <div>
      <Link
        to={`/estudiantes/${matricula.estudiante.idEstudiante}/matriculas/${matricula.idMatricula}/pagos`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Pagos de {matricula.estudiante.nomEst}
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight">{titulo}</h1>
            <EstadoDeCredito estado={credito.estado} />
          </div>
          <p className="mt-1 text-pino-suave">
            {matricula.curso.nomCur}. Registrado el {formatoFecha(credito.fechaCre)}
            {credito.tipo === 'CREDITO' && `, ${credito.nroCuotas} cuotas ${credito.periodoCuotas.toLowerCase()}es`}.
          </p>
        </div>
        {credito.saldo > 0 && (
          <Boton onClick={() => setPagoAbierto(true)} className="self-start sm:self-auto">
            <HandCoins size={18} /> Registrar pago
          </Boton>
        )}
      </div>

      {(exito || error) && (
        <div className="mt-5">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      <dl className="mt-6 grid grid-cols-3 divide-x divide-borde rounded-xl border border-borde bg-white">
        {[
          ['Total', credito.valorCre],
          ['Pagado', credito.pagado],
          ['Saldo', credito.saldo],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="px-4 py-4 sm:px-5">
            <dt className="text-sm text-pino-suave">{etiqueta}</dt>
            <dd
              className={`mt-0.5 text-lg font-extrabold tabular-nums sm:text-2xl ${
                etiqueta === 'Saldo' && Number(valor) > 0 ? 'text-error' : ''
              }`}
            >
              {formatoSoles(Number(valor))}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-xl font-extrabold tracking-tight">Productos</h2>
          <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
            {credito.conceptos.map((c) => (
              <li key={c.idConceptoCredito} className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-bold">{c.producto}</p>
                  <p className="text-sm text-pino-suave">
                    {c.cantidad} × {formatoSoles(c.valorUnidad)}
                    {c.porcenDescuento > 0 && `, descuento ${c.porcenDescuento} % (−${formatoSoles(c.valorDescontado)})`}
                  </p>
                </div>
                <span className="font-extrabold tabular-nums">{formatoSoles(c.valorTotal)}</span>
              </li>
            ))}
          </ul>
          {credito.observacionesCre && (
            <p className="mt-3 rounded-xl bg-niebla px-4 py-3 text-sm text-pino-suave">{credito.observacionesCre}</p>
          )}
        </section>

        <section>
          <h2 className="text-xl font-extrabold tracking-tight">Cronograma</h2>
          <ol className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
            {credito.cuotas.map((c, i) => (
              <li key={c.idCuotaAPagar} className="flex items-center gap-3 p-4">
                <span className="w-7 shrink-0 text-sm font-bold text-pino-suave tabular-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold tabular-nums">{formatoSoles(c.monto)}</p>
                  <p className="text-sm text-pino-suave">
                    Vence el {formatoFecha(c.fecha)}
                    {c.estado === 'PARCIAL' || (c.estado === 'VENCIDA' && c.pagado > 0)
                      ? `. Pagado ${formatoSoles(c.pagado)}`
                      : ''}
                  </p>
                </div>
                <EstadoDeCuota estado={c.estado} />
              </li>
            ))}
          </ol>
        </section>
      </div>

      <h2 className="mt-10 text-xl font-extrabold tracking-tight">Pagos</h2>
      <div className="mt-4">
        <ListaPagos
          pagos={credito.pagos}
          onAnulado={(mensaje) => {
            setExito(mensaje)
            void cargar()
          }}
        />
      </div>

      <Observaciones
        idCredito={credito.idCredito}
        observaciones={credito.observaciones}
        onCambio={(mensaje) => {
          setExito(mensaje)
          void cargar()
        }}
      />

      <RegistrarPago
        credito={credito}
        abierto={pagoAbierto}
        onCerrar={() => setPagoAbierto(false)}
        onGuardado={(monto) => {
          setPagoAbierto(false)
          setExito(`Pago de ${formatoSoles(monto)} registrado.`)
          void cargar()
        }}
      />
    </div>
  )
}

// Pago de un crédito (store_pago de Laravel)
function RegistrarPago({
  credito,
  abierto,
  onCerrar,
  onGuardado,
}: {
  credito: Detalle
  abierto: boolean
  onCerrar: () => void
  onGuardado: (monto: number) => void
}) {
  const { catalogos, error: errorCatalogos } = useCatalogos()
  const sugerido = credito.proximaCuota?.falta ?? credito.saldo
  const [monto, setMonto] = useState('')
  const [fechaPago, setFechaPago] = useState(hoyEnLima())
  const [idFormaPago, setIdFormaPago] = useState('')
  const [detalle, setDetalle] = useState('')
  const [tipo, setTipo] = useState('00')
  const [idSerieDoc, setIdSerieDoc] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const cerrar = useCallback(() => {
    setError('')
    onCerrar()
  }, [onCerrar])

  const valor = monto === '' ? sugerido : Number(monto)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!(valor > 0)) return setError('El monto debe ser mayor que cero.')
    if (valor > credito.saldo) return setError(`El monto supera el saldo pendiente (${formatoSoles(credito.saldo)}).`)
    setGuardando(true)
    try {
      await api.post(`/creditos/${credito.idCredito}/pagos`, {
        valorPago: valor,
        fechaPago,
        idFormaPago: Number(idFormaPago),
        detallePago: detalle,
        idTipoDoc: tipo,
        idSerieDoc: tipo === '00' ? undefined : Number(idSerieDoc),
      })
      setMonto('')
      setDetalle('')
      onGuardado(valor)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo="Registrar pago" abierto={abierto} onCerrar={cerrar} ancho="grande">
      {!catalogos ? (
        errorCatalogos ? (
          <Aviso texto={errorCatalogos} />
        ) : (
          <div className="grid place-items-center py-10 text-verde">
            <LoaderCircle className="animate-spin" size={26} />
          </div>
        )
      ) : (
        <form onSubmit={guardar} className="space-y-5">
          {error && <Aviso texto={error} />}
          <p className="rounded-xl bg-niebla px-4 py-3 text-sm text-pino-suave">
            Saldo pendiente: <strong className="text-pino">{formatoSoles(credito.saldo)}</strong>
            {credito.proximaCuota &&
              `. Próxima cuota: ${formatoSoles(credito.proximaCuota.falta)} el ${formatoFecha(credito.proximaCuota.fecha)}.`}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="monto"
              etiqueta="Monto (S/)"
              type="number"
              step="0.01"
              min="0.01"
              max={credito.saldo}
              placeholder={sugerido.toFixed(2)}
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
            <Campo
              id="fechaPago"
              etiqueta="Fecha de pago"
              type="date"
              value={fechaPago}
              onChange={(e) => setFechaPago(e.target.value)}
              required
            />
            <Selector
              id="formaPago"
              etiqueta="Forma de pago"
              opciones={catalogos.formasPago.map((f) => ({ valor: String(f.idFormaPago), texto: f.nombreFP }))}
              value={idFormaPago}
              onChange={(e) => setIdFormaPago(e.target.value)}
              required
            />
            <Campo
              id="detalle"
              etiqueta="Detalle (opcional)"
              placeholder="Ej. N° de operación"
              maxLength={500}
              value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
            />
          </div>
          <CamposComprobante
            catalogos={catalogos}
            tipo={tipo}
            idSerieDoc={idSerieDoc}
            onCambiar={(t, s) => {
              setTipo(t)
              setIdSerieDoc(s)
            }}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Boton type="button" variante="secundario" onClick={cerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              Registrar {formatoSoles(valor || 0)}
            </Boton>
          </div>
        </form>
      )}
    </Modal>
  )
}

// Observaciones de cobranza (store/update/destroy_observacion de Laravel)
function Observaciones({
  idCredito,
  observaciones,
  onCambio,
}: {
  idCredito: number
  observaciones: Observacion[]
  onCambio: (mensaje: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [editando, setEditando] = useState<Observacion | null>(null)
  const [fecha, setFecha] = useState(hoyEnLima())
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const cerrar = useCallback(() => setAbierto(false), [])

  function abrir(obs: Observacion | null) {
    setEditando(obs)
    setFecha(obs?.fechaObs ?? hoyEnLima())
    setTexto(obs?.detalleObs ?? '')
    setError('')
    setAbierto(true)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      const datos = { fechaObs: fecha, detalleObs: texto }
      if (editando) await api.patch(`/observaciones/${editando.idObservacion}`, datos)
      else await api.post(`/creditos/${idCredito}/observaciones`, datos)
      setAbierto(false)
      onCambio(editando ? 'Observación actualizada.' : 'Observación agregada.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(obs: Observacion) {
    try {
      await api.delete(`/observaciones/${obs.idObservacion}`)
      onCambio('Observación eliminada.')
    } catch (err) {
      onCambio(mensajeDeError(err))
    }
  }

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Observaciones</h2>
          <p className="mt-0.5 text-pino-suave">Notas de cobranza: compromisos de pago, llamadas, acuerdos.</p>
        </div>
        <Boton variante="secundario" onClick={() => abrir(null)}>
          <Plus size={18} /> Agregar
        </Boton>
      </div>

      {observaciones.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-borde bg-white px-5 py-8 text-center text-pino-suave">
          Sin observaciones.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {observaciones.map((o) => (
            <li key={o.idObservacion} className="flex gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="break-words whitespace-pre-line">{o.detalleObs}</p>
                <p className="mt-1 text-sm text-pino-suave">
                  {formatoFecha(o.fechaObs)}
                  {o.usuario && `, por ${o.usuario}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  onClick={() => abrir(o)}
                  className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                  aria-label="Editar observación"
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={() => eliminar(o)}
                  className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                  aria-label="Eliminar observación"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal titulo={editando ? 'Editar observación' : 'Nueva observación'} abierto={abierto} onCerrar={cerrar}>
        <form onSubmit={guardar} className="space-y-5">
          {error && <Aviso texto={error} />}
          <Campo id="fechaObs" etiqueta="Fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          <label htmlFor="detalleObs" className="block">
            <span className="mb-1.5 block text-sm font-bold">Observación</span>
            <textarea
              id="detalleObs"
              rows={4}
              maxLength={2000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              required
              className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrar}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : 'Agregar observación'}
            </Boton>
          </div>
        </form>
      </Modal>
    </section>
  )
}

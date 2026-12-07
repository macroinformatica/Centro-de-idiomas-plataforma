import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { CalendarClock, ChevronLeft, ChevronRight, LoaderCircle, Wallet } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { formatoFecha, formatoSoles } from '../lib/dinero'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'
import { useCatalogos } from '../finanzas/catalogos'
import LineasProductos from '../finanzas/LineasProductos'
import CamposComprobante from '../finanzas/CamposComprobante'
import ListaPagos from '../finanzas/ListaPagos'
import { EstadoDeCredito } from '../finanzas/Estado'
import { totalDeLineas } from '../finanzas/lineas'
import type { Linea } from '../finanzas/lineas'
import type { FinanzasMatricula } from '../finanzas/tipos'

// Información financiera de una matrícula (index_pago de Laravel)
export default function PagosMatricula() {
  const { id, idMatricula } = useParams()
  const [datos, setDatos] = useState<FinanzasMatricula | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [contadoAbierto, setContadoAbierto] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<FinanzasMatricula>(`/matriculas/${idMatricula}/finanzas`)
      setDatos(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [idMatricula])

  useEffect(() => {
    let activo = true
    api
      .get<FinanzasMatricula>(`/matriculas/${idMatricula}/finanzas`)
      .then(({ data }) => activo && setDatos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idMatricula])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 4000)
    return () => clearTimeout(t)
  }, [exito])

  const volver = (
    <Link
      to={`/estudiantes/${id}`}
      className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
    >
      <ChevronLeft size={18} /> {datos?.matricula.estudiante.nomEst ?? 'Ficha del estudiante'}
    </Link>
  )

  if (error && !datos) {
    return (
      <div className="space-y-4">
        {volver}
        <Aviso texto={error} />
      </div>
    )
  }

  if (!datos) {
    return (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const { matricula, creditos, pagos, totales } = datos

  return (
    <div>
      {volver}

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Pagos</h1>
          <p className="mt-1 text-pino-suave">
            {matricula.curso.nomCur}, matrícula del {formatoFecha(matricula.fecMat)}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" onClick={() => setContadoAbierto(true)}>
            <Wallet size={18} /> Pago al contado
          </Boton>
          <Link
            to={`/estudiantes/${id}/matriculas/${idMatricula}/creditos/nuevo`}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-verde px-4 py-2.5 text-[15px] font-bold text-white hover:bg-verde-oscuro"
          >
            <CalendarClock size={18} /> Nuevo crédito
          </Link>
        </div>
      </div>

      {(exito || error) && (
        <div className="mt-5">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      <dl className="mt-6 grid grid-cols-3 divide-x divide-borde rounded-xl border border-borde bg-white">
        {[
          ['Total', totales.total],
          ['Pagado', totales.pagado],
          ['Saldo', totales.saldo],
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

      <h2 className="mt-10 text-xl font-extrabold tracking-tight">Créditos y ventas</h2>
      {creditos.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-borde bg-white px-5 py-10 text-center text-pino-suave">
          Aún no hay cobros para esta matrícula. Registra un pago al contado o crea un crédito en cuotas.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {creditos.map((c) => (
            <li key={c.idCredito}>
              <Link to={`/creditos/${c.idCredito}`} className="flex items-center gap-4 p-4 hover:bg-niebla/60">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-extrabold">
                      {c.tipo === 'CONTADO' ? 'Pago al contado' : `Crédito N° ${c.idCredito}`}
                    </p>
                    <EstadoDeCredito estado={c.estado} />
                  </div>
                  <p className="truncate text-sm text-pino-suave">
                    {formatoFecha(c.fechaCre)}. {c.conceptos.join(', ')}
                    {c.tipo === 'CREDITO' && `. ${c.nroCuotas} cuotas, ${c.periodoCuotas.toLowerCase()}`}
                  </p>
                  {c.estado !== 'PAGADO' && c.proximaCuota && (
                    <p className="text-sm font-semibold text-pino">
                      Próximo pago: {formatoSoles(c.proximaCuota.falta)} el {formatoFecha(c.proximaCuota.fecha)}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-extrabold tabular-nums">{formatoSoles(c.valorCre)}</p>
                  {c.saldo > 0 && <p className="text-sm text-error tabular-nums">Debe {formatoSoles(c.saldo)}</p>}
                </div>
                <ChevronRight size={18} className="shrink-0 text-pino-suave" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-extrabold tracking-tight">Pagos registrados</h2>
      <div className="mt-4">
        <ListaPagos
          pagos={pagos}
          onAnulado={(mensaje) => {
            setExito(mensaje)
            void cargar()
          }}
        />
      </div>

      <PagoAlContado
        idMatricula={Number(idMatricula)}
        abierto={contadoAbierto}
        onCerrar={() => setContadoAbierto(false)}
        onGuardado={(total) => {
          setContadoAbierto(false)
          setExito(`Pago de ${formatoSoles(total)} registrado.`)
          void cargar()
        }}
      />
    </div>
  )
}

// Venta de productos pagada en el momento (pagarProducto de Laravel)
function PagoAlContado({
  idMatricula,
  abierto,
  onCerrar,
  onGuardado,
}: {
  idMatricula: number
  abierto: boolean
  onCerrar: () => void
  onGuardado: (total: number) => void
}) {
  const { catalogos, error: errorCatalogos } = useCatalogos()
  const [lineas, setLineas] = useState<Linea[]>([])
  const [idFormaPago, setIdFormaPago] = useState('')
  const [detalle, setDetalle] = useState('')
  const [tipo, setTipo] = useState('00')
  const [idSerieDoc, setIdSerieDoc] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cerrar = useCallback(() => {
    setLineas([])
    setDetalle('')
    setError('')
    onCerrar()
  }, [onCerrar])

  const total = catalogos ? totalDeLineas(lineas, catalogos) : 0

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (lineas.length === 0) return setError('Agrega al menos un producto.')
    if (total <= 0) return setError('El total debe ser mayor que cero.')
    setGuardando(true)
    try {
      const { data } = await api.post<{ total: number }>(`/matriculas/${idMatricula}/pagos-contado`, {
        conceptos: lineas,
        idFormaPago: Number(idFormaPago),
        detallePago: detalle,
        idTipoDoc: tipo,
        idSerieDoc: tipo === '00' ? undefined : Number(idSerieDoc),
      })
      setLineas([])
      setDetalle('')
      onGuardado(data.total)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo="Pago al contado" abierto={abierto} onCerrar={cerrar} ancho="grande">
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
          <LineasProductos catalogos={catalogos} lineas={lineas} onCambiar={setLineas} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Selector
              id="idFormaPago"
              etiqueta="Forma de pago"
              opciones={catalogos.formasPago.map((f) => ({ valor: String(f.idFormaPago), texto: f.nombreFP }))}
              value={idFormaPago}
              onChange={(e) => setIdFormaPago(e.target.value)}
              required
            />
            <Campo
              id="detallePago"
              etiqueta="Detalle (opcional)"
              placeholder="Ej. N° de operación Yape"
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
            <Boton type="submit" cargando={guardando} disabled={lineas.length === 0}>
              Cobrar {formatoSoles(total)}
            </Boton>
          </div>
        </form>
      )}
    </Modal>
  )
}

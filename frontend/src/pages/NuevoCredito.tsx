import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft, LoaderCircle, RotateCcw } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { aCentimos, aSoles, formatoSoles, hoyEnLima, sumarPeriodo } from '../lib/dinero'
import { Aviso, Boton, Campo, Selector } from '../components/ui'
import { useCatalogos } from '../finanzas/catalogos'
import LineasProductos from '../finanzas/LineasProductos'
import { totalDeLineas } from '../finanzas/lineas'
import type { Linea } from '../finanzas/lineas'

interface CuotaEditable {
  fecha: string
  monto: string // texto para poder editar libremente
  inicial: boolean // true = es el pago inicial
}

const PERIODOS = [
  { valor: 'Mensual', texto: 'Mensual' },
  { valor: 'Quincenal', texto: 'Quincenal (cada 15 días)' },
  { valor: 'Semanal', texto: 'Semanal' },
]

// Arma el cronograma igual que crearCuotas() de Laravel:
// el pago inicial va como primera cuota y el resto se divide en partes iguales.
// Los céntimos que sobran se suman a la última cuota.
function generarCronograma(total: number, inicial: number, fecha: string, periodo: string, nro: number) {
  const cuotas: CuotaEditable[] = []
  const totalC = aCentimos(total)
  const inicialC = Math.min(aCentimos(inicial), totalC)
  if (inicialC > 0) cuotas.push({ fecha, monto: aSoles(inicialC).toFixed(2), inicial: true })

  const resto = totalC - inicialC
  const base = Math.floor(resto / nro)
  for (let i = 0; i < nro; i++) {
    const monto = i === nro - 1 ? resto - base * (nro - 1) : base
    cuotas.push({ fecha: sumarPeriodo(fecha, periodo, i), monto: aSoles(monto).toFixed(2), inicial: false })
  }
  return cuotas
}

export default function NuevoCredito() {
  const { id, idMatricula } = useParams()
  const navegar = useNavigate()
  const { catalogos, error: errorCatalogos } = useCatalogos()

  const [lineas, setLineas] = useState<Linea[]>([])
  const [pagoInicial, setPagoInicial] = useState('0')
  const [fechaPrimCuota, setFechaPrimCuota] = useState(hoyEnLima())
  const [periodo, setPeriodo] = useState('Mensual')
  const [nroCuotas, setNroCuotas] = useState('3')
  const [observaciones, setObservaciones] = useState('')
  // null = cronograma automático; si el usuario edita una cuota, se guarda aquí
  const [editadas, setEditadas] = useState<CuotaEditable[] | null>(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const total = catalogos ? totalDeLineas(lineas, catalogos) : 0
  const nro = Math.min(60, Math.max(1, Math.floor(Number(nroCuotas)) || 1))
  const inicial = Math.max(0, Number(pagoInicial) || 0)

  const automatico = useMemo(
    () => (total > 0 ? generarCronograma(total, inicial, fechaPrimCuota, periodo, nro) : []),
    [total, inicial, fechaPrimCuota, periodo, nro],
  )
  const cuotas = editadas ?? automatico
  const suma = aSoles(cuotas.reduce((s, c) => s + aCentimos(Number(c.monto) || 0), 0))
  const diferencia = aSoles(aCentimos(total) - aCentimos(suma))

  // Al cambiar los datos base, el cronograma vuelve a calcularse solo
  function cambiarBase(accion: () => void) {
    accion()
    setEditadas(null)
  }

  function editarCuota(i: number, cambio: Partial<CuotaEditable>) {
    setEditadas(cuotas.map((c, j) => (j === i ? { ...c, ...cambio } : c)))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (lineas.length === 0) return setError('Agrega al menos un producto.')
    if (inicial >= total) return setError('El pago inicial cubre todo. Para eso usa "Pago al contado".')
    if (diferencia !== 0) return setError('Las cuotas no suman el total. Ajusta los montos o restablece el cronograma.')

    setGuardando(true)
    try {
      const { data } = await api.post<{ idCredito: number }>(`/matriculas/${idMatricula}/creditos`, {
        conceptos: lineas,
        pagoAnticipado: inicial,
        fechaPrimCuota,
        periodoCuotas: periodo,
        nroCuotas: nro,
        cuotas: cuotas.map((c) => ({ fecha: c.fecha, monto: Number(c.monto) })),
        observacionesCre: observaciones,
      })
      navegar(`/creditos/${data.idCredito}`, { replace: true, state: { creado: true } })
    } catch (err) {
      setError(mensajeDeError(err))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div>
      <Link
        to={`/estudiantes/${id}/matriculas/${idMatricula}/pagos`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Pagos de la matrícula
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Nuevo crédito</h1>
      <p className="mt-1 text-pino-suave">Elige qué se cobra y en cuántas cuotas se pagará.</p>

      {!catalogos ? (
        errorCatalogos ? (
          <div className="mt-6">
            <Aviso texto={errorCatalogos} />
          </div>
        ) : (
          <div className="grid place-items-center py-20 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : (
        <form onSubmit={guardar} className="mt-6 space-y-6">
          {error && <Aviso texto={error} />}

          <section className="rounded-xl border border-borde bg-white p-5">
            <h2 className="mb-4 text-lg font-extrabold">Productos</h2>
            <LineasProductos catalogos={catalogos} lineas={lineas} onCambiar={(l) => cambiarBase(() => setLineas(l))} />
          </section>

          <section className="rounded-xl border border-borde bg-white p-5">
            <h2 className="mb-4 text-lg font-extrabold">Condiciones</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Campo
                id="pagoInicial"
                etiqueta="Pago inicial (S/)"
                type="number"
                min={0}
                step="0.01"
                value={pagoInicial}
                onChange={(e) => cambiarBase(() => setPagoInicial(e.target.value))}
              />
              <Campo
                id="fechaPrimCuota"
                etiqueta="Primera cuota"
                type="date"
                value={fechaPrimCuota}
                onChange={(e) => cambiarBase(() => setFechaPrimCuota(e.target.value))}
                required
              />
              <Selector
                id="periodo"
                etiqueta="Frecuencia"
                opciones={PERIODOS}
                value={periodo}
                onChange={(e) => cambiarBase(() => setPeriodo(e.target.value))}
              />
              <Campo
                id="nroCuotas"
                etiqueta="Número de cuotas"
                type="number"
                min={1}
                max={60}
                value={nroCuotas}
                onChange={(e) => cambiarBase(() => setNroCuotas(e.target.value))}
                required
              />
            </div>
            <div className="mt-4">
              <Campo
                id="observaciones"
                etiqueta="Observaciones (opcional)"
                maxLength={1000}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
              />
            </div>
          </section>

          <section className="rounded-xl border border-borde bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold">Cronograma</h2>
                <p className="text-sm text-pino-suave">Puedes cambiar la fecha o el monto de cualquier cuota.</p>
              </div>
              {editadas && (
                <Boton type="button" variante="secundario" onClick={() => setEditadas(null)}>
                  <RotateCcw size={16} /> Restablecer
                </Boton>
              )}
            </div>

            {cuotas.length === 0 ? (
              <p className="rounded-xl border border-dashed border-borde px-4 py-8 text-center text-sm text-pino-suave">
                Agrega productos para ver el cronograma.
              </p>
            ) : (
              <>
                <ol className="divide-y divide-borde rounded-xl border border-borde">
                  {cuotas.map((c, i) => {
                    const numero = c.inicial ? 'Inicial' : `Cuota ${cuotas.slice(0, i).filter((x) => !x.inicial).length + 1}`
                    return (
                      <li key={i} className="grid grid-cols-2 items-center gap-2 px-3 py-2.5 sm:grid-cols-[7rem_12rem_10rem] sm:gap-3">
                        <span className="col-span-2 text-sm font-bold sm:col-span-1">{numero}</span>
                        <input
                          type="date"
                          aria-label={`Fecha de ${numero}`}
                          value={c.fecha}
                          onChange={(e) => editarCuota(i, { fecha: e.target.value })}
                          className="w-full rounded-lg border border-borde px-2 py-1.5 text-sm focus:border-verde focus:outline-none"
                          required
                        />
                        <div className="relative">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-pino-suave">
                            S/
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            aria-label={`Monto de ${numero}`}
                            value={c.monto}
                            onChange={(e) => editarCuota(i, { monto: e.target.value })}
                            className="w-full rounded-lg border border-borde py-1.5 pr-2 pl-8 text-right text-sm tabular-nums focus:border-verde focus:outline-none"
                            required
                          />
                        </div>
                      </li>
                    )
                  })}
                </ol>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-niebla px-4 py-3">
                  <span className="text-sm text-pino-suave">
                    Suma de cuotas: <strong className="text-pino tabular-nums">{formatoSoles(suma)}</strong> de{' '}
                    <strong className="text-pino tabular-nums">{formatoSoles(total)}</strong>
                  </span>
                  {diferencia !== 0 && (
                    <span className="text-sm font-bold text-error">
                      {diferencia > 0 ? `Faltan ${formatoSoles(diferencia)}` : `Sobran ${formatoSoles(-diferencia)}`}
                    </span>
                  )}
                </div>
              </>
            )}
          </section>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link
              to={`/estudiantes/${id}/matriculas/${idMatricula}/pagos`}
              className="inline-flex items-center justify-center rounded-lg border border-borde bg-white px-4 py-2.5 font-bold hover:bg-niebla"
            >
              Cancelar
            </Link>
            <Boton type="submit" cargando={guardando} disabled={lineas.length === 0 || diferencia !== 0}>
              Crear crédito de {formatoSoles(total)}
            </Boton>
          </div>
        </form>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, FileText, LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { aCentimos, aSoles, formatoFecha, formatoSoles } from '../../lib/dinero'
import { abrirPdf } from '../../lib/descargar'
import { Aviso } from '../../components/ui'
import { EstadoDeCredito, EstadoDeCuota } from '../../finanzas/Estado'
import type { CreditoResumen, Pago } from '../../finanzas/tipos'

interface Datos {
  totales: { total: number; pagado: number; saldo: number }
  matriculas: {
    idMatricula: number
    curso: { idCurso: number; nomCur: string }
    totales: { total: number; pagado: number; saldo: number }
    creditos: CreditoResumen[]
    pagos: Pago[]
  }[]
}

// Estudiante → Mis pagos: cuánto debo, mi cronograma y lo que ya pagué
export default function MisPagos() {
  const [d, setD] = useState<Datos | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Datos>('/estudiante/pagos')
      .then(({ data }) => activo && setD(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [])

  if (!d) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const creditos = d.matriculas.flatMap((m) => m.creditos)
  const vencido = aSoles(
    creditos.reduce(
      (s, c) => s + c.cuotas.filter((q) => q.estado === 'VENCIDA').reduce((x, q) => x + aCentimos(q.monto) - aCentimos(q.pagado), 0),
      0,
    ),
  )
  // La próxima cuota que todavía no vence (las vencidas ya salen en el aviso rojo)
  const proxima = creditos
    .flatMap((c) => c.cuotas)
    .filter((q) => q.estado === 'PENDIENTE' || q.estado === 'PARCIAL')
    .map((q) => ({ fecha: q.fecha, falta: aSoles(aCentimos(q.monto) - aCentimos(q.pagado)) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0]

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Mis pagos</h1>
      <p className="mt-1 text-pino-suave">Tu estado de cuenta: cuotas, pagos y comprobantes.</p>
      {error && (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      )}

      {d.matriculas.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          Todavía no tienes pagos ni cuotas registradas.
        </p>
      ) : (
        <>
          {vencido > 0 && (
            <p role="alert" className="mt-6 flex items-start gap-2.5 rounded-xl bg-error/10 px-4 py-3 text-error">
              <AlertTriangle size={19} className="mt-0.5 shrink-0" />
              <span>
                Tienes <strong>{formatoSoles(vencido)}</strong> en cuotas vencidas. Acércate a secretaría para ponerte al día.
              </span>
            </p>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div className="rounded-xl bg-pino p-5 text-white">
              <p className="text-sm font-semibold text-white/70">Saldo por pagar</p>
              <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{formatoSoles(d.totales.saldo)}</p>
              <p className="mt-1 text-sm text-white/80">
                {proxima ? `Próxima cuota: ${formatoSoles(proxima.falta)} el ${formatoFecha(proxima.fecha)}` : 'No tienes cuotas pendientes.'}
              </p>
            </div>
            <div className="rounded-xl border border-borde bg-white px-4 py-3">
              <p className="text-sm font-semibold text-pino-suave">Ya pagaste</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatoSoles(d.totales.pagado)}</p>
            </div>
            <div className="rounded-xl border border-borde bg-white px-4 py-3">
              <p className="text-sm font-semibold text-pino-suave">Total de tus cuentas</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatoSoles(d.totales.total)}</p>
            </div>
          </div>

          {d.matriculas.map((m) => (
            <section key={m.idMatricula} className="mt-8">
              <h2 className="text-xl font-extrabold tracking-tight">{m.curso.nomCur}</h2>
              <p className="text-sm text-pino-suave">
                Pagado {formatoSoles(m.totales.pagado)} de {formatoSoles(m.totales.total)}
              </p>

              <ul className="mt-3 space-y-3">
                {m.creditos.map((c) => (
                  <Credito key={c.idCredito} c={c} />
                ))}
              </ul>

              {m.pagos.length > 0 && (
                <>
                  <h3 className="mt-5 font-extrabold">Pagos realizados</h3>
                  <ul className="mt-2 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
                    {m.pagos.map((p) => (
                      <li key={p.idPago} className={`flex items-center gap-3 px-4 py-3 ${p.anulado ? 'text-pino-suave/70' : ''}`}>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">
                            {formatoFecha(p.fechaPago)}
                            {p.anulado && <span className="ml-2 rounded-full bg-error/10 px-2 py-0.5 text-xs font-bold text-error">Anulado</span>}
                          </p>
                          <p className="truncate text-sm text-pino-suave">
                            {p.formaPago}
                            {p.comprobante && ` · ${p.comprobante.tipo} ${p.comprobante.numero}`}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setError('')
                            abrirPdf(`/estudiante/pagos/${p.idPago}/comprobante.pdf`).catch((err) => setError(mensajeDeError(err)))
                          }}
                          className="shrink-0 rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                          aria-label={`Ver ${p.comprobante ? `${p.comprobante.tipo} ${p.comprobante.numero}` : 'recibo'} del ${formatoFecha(p.fechaPago)}`}
                          title={p.comprobante ? `Ver ${p.comprobante.tipo.toLowerCase()}` : 'Ver recibo'}
                        >
                          <FileText size={18} />
                        </button>
                        <span className={`shrink-0 font-extrabold tabular-nums ${p.anulado ? 'line-through' : ''}`}>{formatoSoles(p.valorPago)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  )
}

// Un crédito (o pago al contado) con su cronograma desplegable
function Credito({ c }: { c: CreditoResumen }) {
  const [abierto, setAbierto] = useState(c.estado !== 'PAGADO' && c.tipo === 'CREDITO')
  const conCronograma = c.tipo === 'CREDITO' && c.cuotas.length > 0

  return (
    <li className="overflow-hidden rounded-xl border border-borde bg-white">
      <button
        type="button"
        onClick={() => conCronograma && setAbierto(!abierto)}
        aria-expanded={conCronograma ? abierto : undefined}
        className={`flex w-full items-center gap-3 px-4 py-3 text-left ${conCronograma ? 'hover:bg-niebla/60' : 'cursor-default'}`}
      >
        <div className="min-w-0 flex-1">
          <p className="font-bold break-words">{c.conceptos.join(', ')}</p>
          <p className="text-sm text-pino-suave">
            {c.tipo === 'CONTADO' ? 'Pago al contado' : `${c.cuotas.length} ${c.cuotas.length === 1 ? 'cuota' : 'cuotas'} · ${c.periodoCuotas.toLowerCase()}`} ·{' '}
            {formatoFecha(c.fechaCre)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right sm:flex-row sm:items-center sm:gap-3">
          <div>
            <p className="font-extrabold tabular-nums">{formatoSoles(c.valorCre)}</p>
            {c.saldo > 0 && <p className="text-xs text-pino-suave tabular-nums">debes {formatoSoles(c.saldo)}</p>}
          </div>
          <EstadoDeCredito estado={c.estado} />
        </div>
        {conCronograma && <ChevronDown size={18} className={`shrink-0 text-pino-suave transition-transform ${abierto ? 'rotate-180' : ''}`} />}
      </button>
      {conCronograma && abierto && (
        <ol className="divide-y divide-borde border-t border-borde bg-niebla/40">
          {c.cuotas.map((q, i) => (
            <li key={q.idCuotaAPagar ?? i} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="w-16 shrink-0 font-bold">Cuota {i + 1}</span>
              <span className="min-w-0 flex-1 text-pino-suave">
                <span className="hidden sm:inline">vence </span>
                {formatoFecha(q.fecha)}
              </span>
              <span className="shrink-0 font-bold tabular-nums">{formatoSoles(q.monto)}</span>
              <EstadoDeCuota estado={q.estado} />
            </li>
          ))}
        </ol>
      )}
    </li>
  )
}

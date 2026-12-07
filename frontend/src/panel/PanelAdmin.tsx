import { Link } from 'react-router'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, GraduationCap, UserPlus } from 'lucide-react'
import { formatoFecha, formatoSoles } from '../lib/dinero'
import Avatar from '../components/Avatar'
import GraficoIngresos from './GraficoIngresos'
import { Cifra, Fila, Seccion, Vacio } from './piezas'

export interface DatosAdmin {
  hoy: string
  cobradoHoy: number
  cobradoMes: number
  cobradoTramoPasado: number
  matriculasMes: number
  estudiantes: number
  estudiantesMes: number
  ingresosPorMes: { mes: string; etiqueta: string; total: number }[]
  porFormaPago: { nombre: string; total: number }[]
  morosos: {
    total: number
    alumnos: number
    lista: {
      idCredito: number
      estudiante: { idEstudiante: number; nomEst: string; fotoEst: string | null } | null
      curso: string | null
      vencido: number
      desde: string
      diasAtraso: number
    }[]
  }
  ultimosPagos: {
    idPago: number
    idCredito: number
    fecha: string
    monto: number
    anulado: boolean
    formaPago: string | null
    estudiante: { idEstudiante: number; nomEst: string; fotoEst: string | null } | null
  }[]
}

// Panel del administrador: plata, matrículas y quién debe
export default function PanelAdmin({ d }: { d: DatosAdmin }) {
  const cambio = d.cobradoTramoPasado > 0 ? Math.round(((d.cobradoMes - d.cobradoTramoPasado) / d.cobradoTramoPasado) * 100) : null
  const sube = (cambio ?? 0) >= 0
  const maxForma = Math.max(1, ...d.porFormaPago.map((f) => f.total))

  return (
    <div className="space-y-5">
      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        {/* La cifra principal del panel */}
        <div className="rounded-xl bg-pino p-5 text-white">
          <p className="text-sm font-semibold text-white/70">Cobrado este mes</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">{formatoSoles(d.cobradoMes)}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/80">
            <span>Hoy: {formatoSoles(d.cobradoHoy)}</span>
            {cambio !== null && (
              <span
                className="inline-flex items-center gap-0.5 rounded-full bg-white/12 px-2 py-0.5 font-semibold"
                title="Comparado con los mismos días del mes pasado"
              >
                {sube ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                {sube ? '+' : '−'}
                {Math.abs(cambio)} % vs. mes pasado
              </span>
            )}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:contents">
          <Cifra titulo="Matrículas del mes" valor={d.matriculasMes} icono={UserPlus} a="/estudiantes" />
          <Cifra
            titulo="Estudiantes"
            valor={d.estudiantes}
            detalle={d.estudiantesMes ? `+${d.estudiantesMes} este mes` : 'Ninguno nuevo este mes'}
            icono={GraduationCap}
            a="/estudiantes"
          />
          <div className="col-span-2 sm:col-span-1">
            <Cifra
              titulo="Cuotas vencidas"
              valor={formatoSoles(d.morosos.total)}
              detalle={d.morosos.alumnos ? `${d.morosos.alumnos} ${d.morosos.alumnos === 1 ? 'alumno' : 'alumnos'} con deuda` : 'Nadie debe. ¡Bien!'}
              icono={AlertTriangle}
              tono={d.morosos.total > 0 ? 'alerta' : 'normal'}
              a="/cobranza"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Seccion titulo="Ingresos de los últimos 6 meses">
          <div className="p-4">
            <GraficoIngresos meses={d.ingresosPorMes} />
          </div>
        </Seccion>
        <Seccion titulo="Este mes por forma de pago">
          {d.porFormaPago.length === 0 ? (
            <Vacio texto="Todavía no hay cobros este mes." />
          ) : (
            <ul className="space-y-3 p-4">
              {d.porFormaPago.map((f) => (
                <li key={f.nombre}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold">{f.nombre}</span>
                    <span className="shrink-0 font-bold tabular-nums">{formatoSoles(f.total)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-menta">
                    <div className="h-2 rounded-full bg-verde" style={{ width: `${(f.total / maxForma) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <Seccion
          titulo="Cuotas vencidas"
          accion={
            <Link to="/cobranza" className="text-sm font-bold text-verde-oscuro hover:underline">
              Ir a cobranza
            </Link>
          }
        >
          {d.morosos.lista.length === 0 ? (
            <Vacio texto="No hay cuotas vencidas." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.morosos.lista.map((m) => (
                <Fila
                  key={m.idCredito}
                  a={`/creditos/${m.idCredito}`}
                  derecha={
                    <span className="shrink-0 text-right">
                      <span className="block font-extrabold text-error tabular-nums">{formatoSoles(m.vencido)}</span>
                      <span className="block text-xs text-pino-suave">
                        {m.diasAtraso} {m.diasAtraso === 1 ? 'día' : 'días'} de atraso
                      </span>
                    </span>
                  }
                >
                  <div className="flex items-center gap-3">
                    <span className="hidden sm:block">
                      <Avatar nombre={m.estudiante?.nomEst ?? '?'} foto={m.estudiante?.fotoEst} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{m.estudiante?.nomEst}</p>
                      <p className="truncate text-sm text-pino-suave">
                        {m.curso}
                      </p>
                    </div>
                  </div>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion
          titulo="Últimos pagos"
          accion={
            <Link to="/caja" className="text-sm font-bold text-verde-oscuro hover:underline">
              Cierre de caja
            </Link>
          }
        >
          {d.ultimosPagos.length === 0 ? (
            <Vacio texto="Todavía no hay pagos." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.ultimosPagos.map((p) => (
                <Fila
                  key={p.idPago}
                  a={`/creditos/${p.idCredito}`}
                  derecha={
                    <span className={`shrink-0 font-extrabold tabular-nums ${p.anulado ? 'text-pino-suave/60 line-through' : ''}`}>
                      {formatoSoles(p.monto)}
                    </span>
                  }
                >
                  <div className="flex items-center gap-3">
                    <span className="hidden sm:block">
                      <Avatar nombre={p.estudiante?.nomEst ?? '?'} foto={p.estudiante?.fotoEst} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{p.estudiante?.nomEst}</p>
                      <p className="truncate text-sm text-pino-suave">
                        {formatoFecha(p.fecha)} · {p.formaPago}
                        {p.anulado && ' · Anulado'}
                      </p>
                    </div>
                  </div>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  )
}

import { ESTILO_ESTADO, fechaCompleta } from '../academico/asistencia'
import type { MiModulo } from './tipos'

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const diaSemana = (f: string) => DIAS[new Date(`${f}T12:00:00Z`).getUTCDay()]

// Mi asistencia en el módulo: resumen y cada clase
export default function AsistenciaPropia({ asistencia }: { asistencia: MiModulo['asistencia'] }) {
  const { resumen, registros } = asistencia

  if (registros.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
        Tu docente todavía no registró asistencia en este módulo.
      </p>
    )
  }

  const cifras = [
    { texto: 'Clases', valor: resumen.clases, clase: '' },
    { texto: 'Asistí', valor: resumen.asistencias, clase: 'text-verde-oscuro' },
    { texto: 'Tardanzas', valor: resumen.tardanzas, clase: 'text-amber-700' },
    { texto: 'Faltas', valor: resumen.faltas, clase: 'text-error' },
    { texto: 'Justificadas', valor: resumen.justificadas, clase: 'text-sky-800' },
  ]

  return (
    <div>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {cifras.map((c) => (
          <div key={c.texto} className="rounded-xl border border-borde bg-white px-4 py-3">
            <dt className="text-sm text-pino-suave">{c.texto}</dt>
            <dd className={`text-2xl font-extrabold tabular-nums ${c.clase}`}>{c.valor}</dd>
          </div>
        ))}
      </dl>

      <ul className="mt-5 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
        {registros.map((r) => {
          const estilo = r.estado ? ESTILO_ESTADO[r.estado] : null
          return (
            <li key={r.fecha} className="flex items-start gap-4 px-4 py-3">
              <div className="w-24 shrink-0">
                <p className="font-bold tabular-nums">{fechaCompleta(r.fecha)}</p>
                <p className="text-sm text-pino-suave">{diaSemana(r.fecha)}</p>
              </div>
              <div className="min-w-0 flex-1">
                {r.tema && <p className="break-words">{r.tema}</p>}
                {r.observacion && <p className="text-sm break-words text-pino-suave">Nota del docente: {r.observacion}</p>}
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold ${estilo ? estilo.clase : 'bg-niebla text-pino-suave'}`}
              >
                {estilo ? estilo.texto : 'Sin registro'}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

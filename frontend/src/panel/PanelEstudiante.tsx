import { Link } from 'react-router'
import { AlertTriangle, CalendarClock, ClipboardList, FileQuestion, Wallet } from 'lucide-react'
import { fechaHora } from '../academico/tareas'
import { formatoFecha, formatoSoles } from '../lib/dinero'
import { puntos } from '../examenes/tipos'
import { Cifra, Fila, Seccion, Vacio } from './piezas'

interface Ubicacion {
  idGrupo: number
  curso: string | null
  nroModulo: number
}

export interface DatosEstudiante {
  tareasPendientes: (Ubicacion & {
    idRecurso: number
    titulo: string
    fechaFin: string | null
    horaFin: string | null
    devuelta: boolean // el docente pidió corregirla
    tarde: boolean // ya pasó la fecha, pero aún se acepta
  })[]
  totalTareasPendientes: number
  examenesPendientes: (Ubicacion & { idCuestionario: number; titulo: string; minutos: number; enCurso: boolean })[]
  calificaciones: (Ubicacion & { tipo: 'TAREA' | 'EXAMEN'; id: number; titulo: string; nota: number; sobre: number; fecha: string })[]
  promedios: { idGrupo: number; curso: string | null; nroModulo: number; final: number | null }[]
  cuenta: { saldo: number; vencido: number; proxima: { fecha: string; monto: number } | null }
}

// Panel del estudiante: qué tiene que hacer y cómo va
export default function PanelEstudiante({ d }: { d: DatosEstudiante }) {
  const { cuenta } = d
  return (
    <div className="space-y-5">
      {cuenta.vencido > 0 && (
        <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-error/10 px-4 py-3 text-error">
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />
          <span>
            Tienes <strong>{formatoSoles(cuenta.vencido)}</strong> en cuotas vencidas. Acércate a secretaría para ponerte al día. <Link to="/mis-pagos" className="font-bold underline">Ver mis pagos</Link>
          </span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra titulo="Tareas por entregar" valor={d.totalTareasPendientes} icono={ClipboardList} tono={d.totalTareasPendientes ? 'alerta' : 'normal'} />
        <Cifra titulo="Exámenes por dar" valor={d.examenesPendientes.length} icono={FileQuestion} />
        <Cifra
          titulo="Próxima cuota"
          valor={cuenta.proxima ? formatoSoles(cuenta.proxima.monto) : '—'}
          detalle={cuenta.proxima ? `vence el ${formatoFecha(cuenta.proxima.fecha)}` : 'no tienes cuotas pendientes'}
          icono={CalendarClock}
          a="/mis-pagos"
        />
        <Cifra titulo="Saldo por pagar" valor={formatoSoles(cuenta.saldo)} icono={Wallet} tono={cuenta.vencido > 0 ? 'alerta' : 'normal'} a="/mis-pagos" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Seccion titulo="Tareas por entregar">
          {d.tareasPendientes.length === 0 ? (
            <Vacio texto="No tienes tareas pendientes." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.tareasPendientes.map((t) => (
                <Fila key={t.idRecurso} a={`/mis-cursos/${t.idGrupo}/tareas/${t.idRecurso}`}>
                  <p className="truncate font-bold">{t.titulo}</p>
                  <p className="truncate text-sm text-pino-suave">
                    {t.devuelta ? (
                      <b className="text-orange-700">Por corregir</b>
                    ) : t.tarde ? (
                      <b className="text-orange-700">Fuera de plazo</b>
                    ) : null}
                    {t.devuelta || t.tarde ? ' · ' : ''}
                    Módulo {t.nroModulo} · {t.fechaFin ? `hasta el ${fechaHora(t.fechaFin, t.horaFin)}` : 'sin fecha límite'}
                  </p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Exámenes disponibles">
          {d.examenesPendientes.length === 0 ? (
            <Vacio texto="No tienes exámenes por dar ahora." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.examenesPendientes.map((e) => (
                <Fila
                  key={e.idCuestionario}
                  a={`/mis-cursos/${e.idGrupo}/examenes/${e.idCuestionario}`}
                  derecha={
                    e.enCurso && <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-sm font-bold text-amber-800">En curso</span>
                  }
                >
                  <p className="truncate font-bold">{e.titulo}</p>
                  <p className="truncate text-sm text-pino-suave">
                    Módulo {e.nroModulo} · {e.minutos} min
                  </p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Seccion titulo="Últimas calificaciones">
          {d.calificaciones.length === 0 ? (
            <Vacio texto="Todavía no tienes calificaciones." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.calificaciones.map((c) => (
                <Fila
                  key={`${c.tipo}-${c.id}`}
                  a={c.tipo === 'TAREA' ? `/mis-cursos/${c.idGrupo}/tareas/${c.id}` : `/mis-cursos/${c.idGrupo}/intentos/${c.id}`}
                  derecha={
                    <span className="shrink-0 rounded-lg bg-menta px-2.5 py-1 font-extrabold text-verde-oscuro tabular-nums">
                      {puntos(c.nota)}
                      <span className="text-sm font-semibold"> / {c.sobre}</span>
                    </span>
                  }
                >
                  <p className="truncate font-bold">{c.titulo}</p>
                  <p className="truncate text-sm text-pino-suave">
                    {c.tipo === 'TAREA' ? 'Tarea' : 'Examen'} · Módulo {c.nroModulo}
                  </p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion
          titulo="Mis cursos"
          accion={
            <Link to="/mis-cursos" className="text-sm font-bold text-verde-oscuro hover:underline">
              Ver todo
            </Link>
          }
        >
          {d.promedios.length === 0 ? (
            <Vacio texto="Todavía no estás en ningún grupo." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.promedios.map((p) => (
                <Fila
                  key={p.idGrupo}
                  a={`/mis-cursos/${p.idGrupo}/modulos/${p.nroModulo}`}
                  derecha={
                    <span className={`shrink-0 text-xl font-extrabold tabular-nums ${p.final === null ? 'text-pino-suave/40' : ''}`}>
                      {p.final ?? '—'}
                    </span>
                  }
                >
                  <p className="truncate font-bold">{p.curso}</p>
                  <p className="truncate text-sm text-pino-suave">Nota final del módulo {p.nroModulo}</p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  )
}

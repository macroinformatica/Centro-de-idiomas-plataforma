import { Link } from 'react-router'
import { ClipboardCheck, FileQuestion, GraduationCap, Users } from 'lucide-react'
import { fechaHora } from '../academico/tareas'
import { momento } from '../estudiante/tipos'
import { Cifra, Fila, Seccion, Vacio } from './piezas'

interface Ubicacion {
  idGrupo: number
  nombreGrupo: string
  curso: string | null
  nroModulo: number
}

export interface DatosDocente {
  grupos: number
  alumnos: number
  entregasPorCalificar: number
  examenesAbiertos: number
  intentosEnCurso: number
  porCalificar: (Ubicacion & { idRecurso: number; titulo: string; pendientes: number; ultima: string | null })[]
  porCerrar: (Ubicacion & { idRecurso: number; titulo: string; fechaFin: string; horaFin: string | null })[]
  misGrupos: { idGrupo: number; nombreGrupo: string; curso: string | null; alumnos: number }[]
}

// Panel del docente: lo que tiene pendiente hoy
export default function PanelDocente({ d }: { d: DatosDocente }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra titulo="Por calificar" valor={d.entregasPorCalificar} detalle="entregas de tareas" icono={ClipboardCheck} tono={d.entregasPorCalificar ? 'alerta' : 'normal'} />
        <Cifra
          titulo="Exámenes abiertos"
          valor={d.examenesAbiertos}
          detalle={d.intentosEnCurso ? `${d.intentosEnCurso} alumnos rindiendo ahora` : 'nadie rindiendo ahora'}
          icono={FileQuestion}
        />
        <Cifra titulo="Mis grupos" valor={d.grupos} icono={Users} a="/mis-grupos" />
        <Cifra titulo="Alumnos" valor={d.alumnos} detalle="en todos tus grupos" icono={GraduationCap} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Seccion titulo="Tareas por calificar">
          {d.porCalificar.length === 0 ? (
            <Vacio texto="Estás al día: no hay entregas por calificar." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.porCalificar.map((t) => (
                <Fila
                  key={t.idRecurso}
                  a={`/mis-grupos/${t.idGrupo}/tareas/${t.idRecurso}`}
                  derecha={
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-sm font-bold text-amber-800 tabular-nums">
                      {t.pendientes} por calificar
                    </span>
                  }
                >
                  <p className="truncate font-bold">{t.titulo}</p>
                  <p className="truncate text-sm text-pino-suave">
                    {t.nombreGrupo} · Módulo {t.nroModulo}
                    {t.ultima && ` · última ${momento(t.ultima)}`}
                  </p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Tareas que cierran esta semana">
          {d.porCerrar.length === 0 ? (
            <Vacio texto="Ninguna tarea cierra en los próximos 7 días." />
          ) : (
            <ul className="divide-y divide-borde">
              {d.porCerrar.map((t) => (
                <Fila key={t.idRecurso} a={`/mis-grupos/${t.idGrupo}/tareas/${t.idRecurso}`}>
                  <p className="truncate font-bold">{t.titulo}</p>
                  <p className="truncate text-sm text-pino-suave">
                    {t.nombreGrupo} · cierra el {fechaHora(t.fechaFin, t.horaFin)}
                  </p>
                </Fila>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <Seccion
        titulo="Mis grupos"
        accion={
          <Link to="/mis-grupos" className="text-sm font-bold text-verde-oscuro hover:underline">
            Ver todos
          </Link>
        }
      >
        {d.misGrupos.length === 0 ? (
          <Vacio texto="Aún no tienes grupos asignados." />
        ) : (
          <ul className="grid divide-y divide-borde sm:grid-cols-2 sm:divide-y-0">
            {d.misGrupos.map((g) => (
              <Fila key={g.idGrupo} a={`/mis-grupos/${g.idGrupo}`} derecha={<span className="shrink-0 text-sm text-pino-suave tabular-nums">{g.alumnos} alumnos</span>}>
                <p className="truncate font-bold">{g.nombreGrupo}</p>
                <p className="truncate text-sm text-pino-suave">{g.curso}</p>
              </Fila>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  )
}

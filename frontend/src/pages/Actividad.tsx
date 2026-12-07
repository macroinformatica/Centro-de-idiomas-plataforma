import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, Search, ShieldAlert } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso } from '../components/ui'

interface Registro {
  idActividad: number
  fecha: string
  rol: string
  idUsuario: number | null
  nombre: string
  accion: string
  detalle: string | null
  ruta: string
  ip: string | null
}

interface Pagina {
  datos: Registro[]
  total: number
  pagina: number
  porPagina: number
}

const ROLES = [
  { valor: '', texto: 'Todos' },
  { valor: 'ADMINISTRADOR', texto: 'Personal' },
  { valor: 'DOCENTE', texto: 'Docentes' },
  { valor: 'ESTUDIANTE', texto: 'Estudiantes' },
  { valor: 'PÚBLICO', texto: 'Ingresos fallidos' },
]

const ETIQUETA_ROL: Record<string, { texto: string; clase: string }> = {
  ADMINISTRADOR: { texto: 'Personal', clase: 'bg-pino text-white' },
  DOCENTE: { texto: 'Docente', clase: 'bg-sky-100 text-sky-800' },
  ESTUDIANTE: { texto: 'Estudiante', clase: 'bg-menta text-verde-oscuro' },
  PÚBLICO: { texto: 'Sin sesión', clase: 'bg-error/10 text-error' },
}

const dia = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
const hora = (iso: string) => iso.slice(11, 16)

// Administrador → Actividad: quién hizo qué y cuándo
export default function Actividad() {
  const [filtros, setFiltros] = useState({ buscar: '', rol: '', desde: '', hasta: '' })
  const [pagina, setPagina] = useState(1)
  const [r, setR] = useState<Pagina | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    const t = setTimeout(() => {
      setCargando(true)
      api
        .get<Pagina>('/actividad', { params: { ...filtros, pagina } })
        .then(({ data }) => {
          if (!activo) return
          setError('')
          setR(data)
        })
        .catch((err) => activo && setError(mensajeDeError(err)))
        .finally(() => activo && setCargando(false))
    }, 250)
    return () => {
      activo = false
      clearTimeout(t)
    }
  }, [filtros, pagina])

  const cambiar = (c: Partial<typeof filtros>) => {
    setFiltros({ ...filtros, ...c })
    setPagina(1)
  }
  const totalPaginas = r ? Math.max(1, Math.ceil(r.total / r.porPagina)) : 1

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Actividad</h1>
      <p className="mt-1 text-pino-suave">Quién hizo qué y cuándo: ingresos, cobros, anulaciones, notas y cambios de datos.</p>

      <div className="mt-6 grid gap-3 rounded-xl border border-borde bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_auto_auto]">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-pino-suave" />
          <input
            type="search"
            value={filtros.buscar}
            onChange={(e) => cambiar({ buscar: e.target.value })}
            placeholder="Persona, acción o detalle"
            aria-label="Buscar en la actividad"
            className="w-full rounded-lg border border-borde py-2 pr-3 pl-10 focus:border-verde focus:outline-none"
          />
        </div>
        <select
          aria-label="Quién"
          value={filtros.rol}
          onChange={(e) => cambiar({ rol: e.target.value })}
          className="rounded-lg border border-borde bg-white px-3 py-2 focus:border-verde focus:outline-none"
        >
          {ROLES.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Desde"
          value={filtros.desde}
          onChange={(e) => cambiar({ desde: e.target.value })}
          className="rounded-lg border border-borde px-3 py-2 focus:border-verde focus:outline-none"
        />
        <input
          type="date"
          aria-label="Hasta"
          value={filtros.hasta}
          onChange={(e) => cambiar({ hasta: e.target.value })}
          className="rounded-lg border border-borde px-3 py-2 focus:border-verde focus:outline-none"
        />
      </div>

      {error && (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      )}

      {!r ? (
        !error && (
          <div className="grid place-items-center py-20 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : r.datos.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          No hay actividad con esos filtros.
        </p>
      ) : (
        <div className={`mt-5 overflow-hidden rounded-xl border border-borde bg-white ${cargando ? 'opacity-60' : ''}`}>
          <ul>
            {r.datos.map((a, i) => {
              const d = dia(a.fecha)
              // Encabezado de día cuando cambia la fecha
              const nuevoDia = i === 0 || dia(r.datos[i - 1].fecha) !== d
              const etiqueta = ETIQUETA_ROL[a.rol] ?? { texto: a.rol, clase: 'bg-niebla text-pino-suave' }
              const alerta = a.rol === 'PÚBLICO' || a.accion.startsWith('Anuló') || a.accion.startsWith('Eliminó') || a.accion.startsWith('Desactivó')
              return (
                <li key={a.idActividad}>
                  {nuevoDia && (
                    <p className="border-y border-borde bg-niebla/70 px-4 py-1.5 text-xs font-bold tracking-wide text-pino-suave uppercase first:border-t-0">
                      {d}
                    </p>
                  )}
                  <div className="flex gap-3 px-4 py-3">
                    <span className="w-11 shrink-0 pt-0.5 text-sm font-bold text-pino-suave tabular-nums">{hora(a.fecha)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {alerta && <ShieldAlert size={15} className="text-error" aria-label="Acción delicada" />}
                        <span className="font-bold">{a.accion}</span>
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${etiqueta.clase}`}>{etiqueta.texto}</span>
                        <span className="text-pino">{a.nombre}</span>
                        {a.ip && <span className="text-xs text-pino-suave/70">IP {a.ip.replace(/^::ffff:/, '')}</span>}
                      </p>
                      {a.detalle && <p className="mt-1 text-sm break-words text-pino-suave">{a.detalle}</p>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-borde px-5 py-3 text-sm text-pino-suave">
            <span>
              {r.total} {r.total === 1 ? 'registro' : 'registros'}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPagina((p) => p - 1)}
                disabled={pagina <= 1}
                className="rounded-lg p-1.5 hover:bg-niebla disabled:opacity-40"
                aria-label="Página anterior"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="tabular-nums">
                {pagina} / {totalPaginas}
              </span>
              <button
                onClick={() => setPagina((p) => p + 1)}
                disabled={pagina >= totalPaginas}
                className="rounded-lg p-1.5 hover:bg-niebla disabled:opacity-40"
                aria-label="Página siguiente"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

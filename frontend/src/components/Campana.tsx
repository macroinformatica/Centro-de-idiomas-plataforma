import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Bell, CheckCheck } from 'lucide-react'
import { api } from '../lib/api'

interface AvisoItem {
  idNotificacion: number
  titulo: string
  mensaje: string | null
  enlace: string | null
  leida: boolean
  fecha: string // hora de Lima
}

interface Datos {
  noLeidas: number
  avisos: AvisoItem[]
  ahora: number // momento de la consulta, para calcular "hace 5 min"
}

const CADA = 60_000 // revisa si hay avisos nuevos cada minuto
const LIMA = 5 * 3_600_000 // Lima está en UTC−5 todo el año

// "hace 3 min", "hace 2 h", "ayer", "21/10"
function hace(fecha: string, ahora: number) {
  const min = Math.floor((ahora - LIMA - new Date(`${fecha}Z`).getTime()) / 60_000)
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  if (h < 48) return 'ayer'
  return fecha.slice(0, 10).split('-').reverse().slice(0, 2).join('/')
}

// Campana de avisos (alumnos y docentes): tarea nueva, calificada, devuelta, entrega recibida…
export default function Campana() {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [abierto, setAbierto] = useState(false)
  const { pathname } = useLocation()
  const navegar = useNavigate()

  const cargar = useCallback(() => {
    api
      .get<Omit<Datos, 'ahora'>>('/notificaciones')
      .then(({ data }) => setDatos({ ...data, ahora: Date.now() }))
      .catch(() => undefined)
  }, [])

  // Al entrar, cada minuto, al volver a la pestaña y al cambiar de página
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, CADA)
    const alVolver = () => document.visibilityState === 'visible' && cargar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [cargar, pathname])

  useEffect(() => {
    if (!abierto) return
    const alPresionar = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [abierto])

  function abrir(a: AvisoItem) {
    setAbierto(false)
    if (!a.leida) {
      setDatos((d) =>
        d ? { ...d, noLeidas: Math.max(0, d.noLeidas - 1), avisos: d.avisos.map((x) => (x.idNotificacion === a.idNotificacion ? { ...x, leida: true } : x)) } : d,
      )
      api.patch(`/notificaciones/${a.idNotificacion}/leida`).catch(() => undefined)
    }
    if (a.enlace) navegar(a.enlace)
  }

  function leerTodas() {
    setDatos((d) => (d ? { ...d, noLeidas: 0, avisos: d.avisos.map((x) => ({ ...x, leida: true })) } : d))
    api.post('/notificaciones/leer-todas').catch(() => undefined)
  }

  const n = datos?.noLeidas ?? 0

  return (
    <div className="relative">
      <button
        onClick={() => setAbierto((v) => !v)}
        className="relative grid size-10 place-items-center rounded-full text-pino hover:bg-niebla"
        aria-label={n ? `Avisos: ${n} sin leer` : 'Avisos'}
        aria-expanded={abierto}
      >
        <Bell size={21} />
        {n > 0 && (
          <span className="absolute top-1 right-1 grid min-w-[18px] place-items-center rounded-full bg-error px-1 text-[11px] leading-[18px] font-bold text-white tabular-nums">
            {n > 9 ? '9+' : n}
          </span>
        )}
      </button>

      {abierto && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setAbierto(false)} aria-hidden />
          <div
            role="dialog"
            aria-label="Avisos"
            className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-borde bg-white shadow-[0_20px_50px_-20px_rgba(23,66,58,0.35)] sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-[380px]"
          >
            <div className="flex items-center justify-between border-b border-borde px-4 py-3">
              <p className="font-extrabold">Avisos</p>
              {n > 0 && (
                <button onClick={leerTodas} className="inline-flex items-center gap-1 text-sm font-bold text-verde-oscuro hover:underline">
                  <CheckCheck size={16} /> Marcar todo como leído
                </button>
              )}
            </div>
            {!datos || datos.avisos.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-pino-suave">No tienes avisos todavía.</p>
            ) : (
              <ul className="max-h-[65vh] divide-y divide-borde overflow-y-auto">
                {datos.avisos.map((a) => (
                  <li key={a.idNotificacion}>
                    <button onClick={() => abrir(a)} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-niebla/70 ${a.leida ? '' : 'bg-menta/40'}`}>
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${a.leida ? 'bg-transparent' : 'bg-verde'}`} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[15px] break-words ${a.leida ? 'font-semibold' : 'font-extrabold'}`}>{a.titulo}</span>
                        {a.mensaje && <span className="line-clamp-2 block text-sm text-pino-suave">{a.mensaje}</span>}
                        <span className="mt-0.5 block text-xs text-pino-suave/80">{hace(a.fecha, datos.ahora)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { menuDe, NOMBRE_ROL } from '../lib/menu'
import { cargoDe, NOMBRE_CARGO } from '../lib/permisos'
import Marca from './Marca'
import Campana from './Campana'

export default function Layout() {
  const { usuario, cerrarSesion } = useAuth()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const { pathname } = useLocation()

  if (!usuario) return null
  const grupos = menuDe(usuario)
  const cargo = cargoDe(usuario)
  // Alumnos y docentes reciben avisos (tarea nueva, calificada, devuelta, entrega recibida)
  const conAvisos = usuario.rol === 'ESTUDIANTE' || usuario.rol === 'DOCENTE'
  const actual = grupos
    .flatMap((g) => g.items)
    .find((i) => (i.ruta === '/' ? pathname === '/' : pathname.startsWith(i.ruta)))

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Fondo oscuro al abrir el menú en celular */}
      {menuAbierto && (
        <div
          className="fixed inset-0 z-30 bg-pino/30 lg:hidden"
          onClick={() => setMenuAbierto(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-borde bg-white transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          menuAbierto ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4">
          <Marca />
          <button
            className="rounded-md p-1 text-pino-suave lg:hidden"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-6">
          {grupos.map((grupo) => (
            <div key={grupo.titulo} className="mt-4">
              <p className="px-3 pb-1 text-[13px] font-semibold text-pino-suave">{grupo.titulo}</p>
              {grupo.items.map((item) => (
                <NavLink
                  key={item.ruta}
                  to={item.ruta}
                  end={item.ruta === '/'}
                  onClick={() => setMenuAbierto(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-semibold ${
                      isActive
                        ? 'bg-menta text-verde-oscuro'
                        : 'text-pino hover:bg-niebla'
                    }`
                  }
                >
                  <item.icono size={18} strokeWidth={2} />
                  <span className="flex-1">{item.texto}</span>
                  {!item.listo && (
                    <span className="text-[11px] font-semibold text-pino-suave/70">pronto</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-borde px-6 py-4">
          <p className="truncate text-sm font-bold">{usuario.nombre}</p>
          <p className="text-[13px] text-pino-suave">{cargo ? NOMBRE_CARGO[cargo] : NOMBRE_ROL[usuario.rol]}</p>
          <button
            onClick={cerrarSesion}
            className="mt-3 flex items-center gap-2 text-sm font-semibold text-pino-suave hover:text-error"
          >
            <LogOut size={16} /> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className={`sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-borde bg-white/90 px-4 backdrop-blur sm:px-8 ${
            conAvisos ? '' : 'lg:hidden'
          }`}
        >
          <button
            onClick={() => setMenuAbierto(true)}
            className="rounded-md p-1 lg:hidden"
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>
          <span className="truncate font-bold lg:hidden">{actual?.texto ?? 'Inicio'}</span>
          {conAvisos && (
            <div className="ml-auto">
              <Campana />
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

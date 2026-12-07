import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// Piezas reutilizables del panel de inicio

export function Cifra({
  titulo,
  valor,
  detalle,
  icono: Icono,
  tono = 'normal',
  a,
}: {
  titulo: string
  valor: ReactNode
  detalle?: ReactNode
  icono: LucideIcon
  tono?: 'normal' | 'alerta'
  a?: string
}) {
  const contenido = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-pino-suave">{titulo}</p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tono === 'alerta' ? 'bg-error/10 text-error' : 'bg-menta text-verde-oscuro'}`}>
          <Icono size={17} />
        </span>
      </div>
      <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums">{valor}</p>
      {detalle && <p className="mt-0.5 text-sm text-pino-suave">{detalle}</p>}
    </>
  )
  const clase = 'block rounded-xl border border-borde bg-white p-4'
  return a ? (
    <Link to={a} className={`${clase} hover:border-verde/60`}>
      {contenido}
    </Link>
  ) : (
    <div className={clase}>{contenido}</div>
  )
}

export function Seccion({ titulo, accion, children }: { titulo: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-borde bg-white">
      <header className="flex items-center justify-between gap-3 border-b border-borde px-4 py-3">
        <h2 className="font-extrabold">{titulo}</h2>
        {accion}
      </header>
      {children}
    </section>
  )
}

export function Vacio({ texto }: { texto: string }) {
  return <p className="px-4 py-8 text-center text-sm text-pino-suave">{texto}</p>
}

export function Fila({ a, children, derecha }: { a: string; children: ReactNode; derecha?: ReactNode }) {
  return (
    <li>
      <Link to={a} className="flex items-center gap-3 px-4 py-3 hover:bg-niebla/60">
        <div className="min-w-0 flex-1">{children}</div>
        {derecha}
        <ChevronRight size={17} className="shrink-0 text-pino-suave" />
      </Link>
    </li>
  )
}

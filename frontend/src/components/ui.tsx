import type { ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes } from 'react'
import { LoaderCircle } from 'lucide-react'

// Botones e inputs reutilizables con el estilo del sistema

type Variante = 'principal' | 'secundario' | 'peligro'

const estilos: Record<Variante, string> = {
  principal: 'bg-verde text-white hover:bg-verde-oscuro',
  secundario: 'bg-white text-pino border border-borde hover:bg-niebla',
  peligro: 'bg-error text-white hover:brightness-95',
}

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  cargando?: boolean
}

export function Boton({ variante = 'principal', cargando, className = '', children, disabled, ...props }: BotonProps) {
  return (
    <button
      {...props}
      disabled={disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[15px] font-bold transition-colors disabled:opacity-60 ${estilos[variante]} ${className}`}
    >
      {cargando && <LoaderCircle size={18} className="animate-spin" />}
      {children}
    </button>
  )
}

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string
}

export function Campo({ etiqueta, id, className = '', ...props }: CampoProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm font-bold">{etiqueta}</span>
      <input
        id={id}
        {...props}
        className={`w-full rounded-lg border border-borde bg-white px-3.5 py-2.5 text-[15px] placeholder:text-pino-suave/60 focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15 ${className}`}
      />
    </label>
  )
}

export function Aviso({ texto, tipo = 'error' }: { texto: string; tipo?: 'error' | 'exito' }) {
  return (
    <p
      role="alert"
      className={`rounded-lg px-3.5 py-2.5 text-sm font-semibold ${
        tipo === 'error' ? 'bg-error/10 text-error' : 'bg-menta text-verde-oscuro'
      }`}
    >
      {texto}
    </p>
  )
}

interface SelectorProps extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string
  opciones: { valor: string; texto: string; deshabilitada?: boolean }[]
}

export function Selector({ etiqueta, id, opciones, className = '', ...props }: SelectorProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm font-bold">{etiqueta}</span>
      <select
        id={id}
        {...props}
        className={`w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-[15px] focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15 ${className}`}
      >
        <option value="" disabled hidden>
          Elegir
        </option>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor} disabled={o.deshabilitada}>
            {o.texto}
          </option>
        ))}
      </select>
    </label>
  )
}

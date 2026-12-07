import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  abierto: boolean
  onCerrar: () => void
  children: ReactNode
  ancho?: 'normal' | 'grande'
}

export default function Modal({ titulo, abierto, onCerrar, children, ancho = 'normal' }: Props) {
  // Cerrar con la tecla Esc
  useEffect(() => {
    if (!abierto) return
    const alPresionar = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', alPresionar)
    return () => window.removeEventListener('keydown', alPresionar)
  }, [abierto, onCerrar])

  if (!abierto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-pino/30 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`my-auto w-full ${ancho === 'grande' ? 'max-w-2xl' : 'max-w-md'} rounded-2xl bg-white p-6 shadow-[0_20px_50px_-20px_rgba(23,66,58,0.35)]`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-extrabold tracking-tight">{titulo}</h2>
          <button onClick={onCerrar} className="rounded-md p-1 text-pino-suave" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

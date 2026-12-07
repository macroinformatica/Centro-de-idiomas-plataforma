import type { ReactNode } from 'react'
import Marca from './Marca'

// Pantalla centrada (sin menú) para cambiar o recuperar la contraseña
export default function PantallaSimple({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-niebla px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Marca />
        </div>
        <div className="rounded-2xl border border-borde bg-white p-6 shadow-[0_20px_50px_-30px_rgba(23,66,58,0.35)] sm:p-8">{children}</div>
      </div>
    </div>
  )
}

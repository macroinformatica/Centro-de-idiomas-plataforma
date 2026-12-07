import { useState } from 'react'
import { urlLogo, useEmpresa } from '../lib/empresa'

// Logo + nombre de la empresa (se configuran en Ajustes).
// Si el archivo del logo no existe, solo muestra el nombre.
export default function Marca({ tamano = 'normal' }: { tamano?: 'normal' | 'grande' }) {
  const empresa = useEmpresa()
  const [fallo, setFallo] = useState<string | null>(null)
  const mostrarLogo = empresa.logo && fallo !== empresa.logo

  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {mostrarLogo && (
        <img
          src={urlLogo(empresa.logo!)}
          alt=""
          onError={() => setFallo(empresa.logo)}
          className={`${tamano === 'grande' ? 'size-10' : 'size-8'} shrink-0 rounded-lg bg-white object-contain`}
        />
      )}
      <span className={`truncate font-extrabold tracking-tight ${tamano === 'grande' ? 'text-xl' : 'text-lg'}`}>
        {empresa.nombre}
      </span>
    </span>
  )
}

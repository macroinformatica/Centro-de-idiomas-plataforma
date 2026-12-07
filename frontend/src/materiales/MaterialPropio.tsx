import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso } from '../components/ui'
import TarjetaMaterial from './TarjetaMaterial'
import type { Material } from './tipos'

// Estudiante → pestaña "Material": lo que su docente compartió en este módulo
export default function MaterialPropio({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const [lista, setLista] = useState<Material[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<Material[]>(`/estudiante/grupos/${idGrupo}/modulos/${nroModulo}/materiales`)
      .then(({ data }) => activo && setLista(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idGrupo, nroModulo])

  if (error) return <Aviso texto={error} />
  if (!lista) {
    return (
      <div className="grid place-items-center py-16 text-verde">
        <LoaderCircle className="animate-spin" size={28} />
      </div>
    )
  }
  if (lista.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
        Tu docente aún no compartió material en este módulo.
      </p>
    )
  }

  return (
    <div>
      <p className="text-sm text-pino-suave">Guías, audios y videos que tu docente compartió para este módulo.</p>
      <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
        {lista.map((m) => (
          <TarjetaMaterial key={m.idMaterial} m={m} />
        ))}
      </ul>
    </div>
  )
}

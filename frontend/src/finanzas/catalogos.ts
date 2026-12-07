import { useEffect, useState } from 'react'
import { api, mensajeDeError } from '../lib/api'
import type { Catalogos } from './tipos'

// Carga una sola vez los productos, descuentos, formas de pago y series
let enMemoria: Promise<Catalogos> | null = null

export function useCatalogos() {
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    enMemoria ??= api.get<Catalogos>('/finanzas/catalogos').then((r) => r.data)
    enMemoria
      .then((datos) => activo && setCatalogos(datos))
      .catch((err) => {
        enMemoria = null
        if (activo) setError(mensajeDeError(err))
      })
    return () => {
      activo = false
    }
  }, [])

  return { catalogos, error }
}

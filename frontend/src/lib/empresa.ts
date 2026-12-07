import { useSyncExternalStore } from 'react'
import { api } from './api'

// Nombre y logo de la empresa (de Ajustes) para el login y el menú

export interface Empresa {
  nombre: string
  logo: string | null
}

let actual: Empresa = { nombre: 'Centro de Idiomas', logo: null }
const oyentes = new Set<() => void>()
let pedido: Promise<void> | null = null

function avisar() {
  oyentes.forEach((o) => o())
}

export function refrescarEmpresa() {
  pedido = api
    .get<Empresa>('/ajustes/publico')
    .then(({ data }) => {
      actual = data
      avisar()
    })
    .catch(() => undefined)
  return pedido
}

export function useEmpresa() {
  pedido ??= refrescarEmpresa()
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    () => actual,
  )
}

export const urlLogo = (logo: string) => `/api/archivos/empresa/${encodeURIComponent(logo)}`

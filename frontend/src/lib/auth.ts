import { createContext, useContext } from 'react'

export type Rol = 'ADMINISTRADOR' | 'DOCENTE' | 'ESTUDIANTE'
export type Cargo = 'ADMINISTRADOR' | 'SECRETARIA' | 'CAJA'

export interface Usuario {
  id: number
  nombre: string
  nroDoc: string
  rol: Rol
  cambiarClave?: boolean // contraseña provisional: debe crear una nueva antes de seguir
  cargo?: Cargo // personal administrativo: Administrador, Secretaría o Caja
}

export interface AuthContexto {
  usuario: Usuario | null
  cargando: boolean
  iniciarSesion: (nroDoc: string, password: string) => Promise<void>
  cerrarSesion: () => void
  actualizarUsuario: (cambios: Partial<Usuario>) => void
  renovarSesion: (token: string, usuario: Usuario) => void
}

export const Contexto = createContext<AuthContexto | null>(null)

// En cualquier componente: const { usuario, cerrarSesion } = useAuth()
export function useAuth() {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return contexto
}

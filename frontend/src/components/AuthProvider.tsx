import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api, guardarToken, leerToken } from '../lib/api'
import { Contexto } from '../lib/auth'
import type { Usuario } from '../lib/auth'

// Guarda quién inició sesión y lo comparte con toda la app
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  // Si hay un token guardado, primero hay que validarlo con el backend
  const [cargando, setCargando] = useState(() => leerToken() !== null)

  useEffect(() => {
    if (!leerToken()) return
    api
      .get<Usuario>('/auth/perfil')
      .then(({ data }) => setUsuario(data))
      .catch(() => guardarToken(null))
      .finally(() => setCargando(false))
  }, [])

  // Si el token vence mientras usas el sistema, te devuelve al login
  useEffect(() => {
    const id = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401 && leerToken()) {
        guardarToken(null)
        setUsuario(null)
      }
      return Promise.reject(error)
    })
    return () => api.interceptors.response.eject(id)
  }, [])

  async function iniciarSesion(nroDoc: string, password: string) {
    const { data } = await api.post<{ token: string; usuario: Usuario }>('/auth/login', {
      nroDoc,
      password,
    })
    guardarToken(data.token)
    setUsuario(data.usuario)
  }

  // Ej. al cambiar el nombre en Mi perfil, el menú se actualiza al instante
  function actualizarUsuario(cambios: Partial<Usuario>) {
    setUsuario((u) => (u ? { ...u, ...cambios } : u))
  }

  // Tras cambiar la contraseña el backend entrega un token nuevo
  function renovarSesion(token: string, nuevo: Usuario) {
    guardarToken(token)
    setUsuario(nuevo)
  }

  function cerrarSesion() {
    guardarToken(null)
    setUsuario(null)
  }

  return (
    <Contexto.Provider value={{ usuario, cargando, iniciarSesion, cerrarSesion, actualizarUsuario, renovarSesion }}>
      {children}
    </Contexto.Provider>
  )
}

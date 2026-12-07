import axios from 'axios'

// Cliente para hablar con el backend. Todas las rutas van a /api/...
export const api = axios.create({ baseURL: '/api' })

const CLAVE_TOKEN = 'idiomas.token'

export function leerToken(): string | null {
  try {
    return localStorage.getItem(CLAVE_TOKEN)
  } catch {
    return null
  }
}

export function guardarToken(token: string | null) {
  try {
    if (token) localStorage.setItem(CLAVE_TOKEN, token)
    else localStorage.removeItem(CLAVE_TOKEN)
  } catch {
    /* si el navegador bloquea el almacenamiento, la sesión dura hasta recargar */
  }
}

// Agrega el token a cada petición
api.interceptors.request.use((config) => {
  const token = leerToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Convierte cualquier error del backend en un texto para mostrar
export function mensajeDeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'No hay conexión con el servidor. Revisa que el backend esté encendido.'
    const mensaje = (error.response.data as { message?: string | string[] })?.message
    if (Array.isArray(mensaje)) return mensaje[0]
    if (mensaje) return mensaje
  }
  return 'Ocurrió un error inesperado. Inténtalo otra vez.'
}

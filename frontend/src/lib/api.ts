import axios from 'axios'

// Cliente para hablar con el backend. Todas las rutas van a /api/...
export const api = axios.create({ baseURL: '/api' })

const CLAVE_TOKEN = 'idiomas.token'
const CLAVE_RECORDAR = 'idiomas.recordar'

// "Recordarme": si está marcado, la sesión queda guardada aunque cierres el navegador;
// si no, se borra al cerrarlo.
export function sesionRecordada(): boolean {
  try {
    return localStorage.getItem(CLAVE_RECORDAR) !== 'no'
  } catch {
    return true
  }
}

export function recordarSesion(si: boolean) {
  try {
    localStorage.setItem(CLAVE_RECORDAR, si ? 'si' : 'no')
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}

export function leerToken(): string | null {
  try {
    return localStorage.getItem(CLAVE_TOKEN) ?? sessionStorage.getItem(CLAVE_TOKEN)
  } catch {
    return null
  }
}

export function guardarToken(token: string | null) {
  try {
    localStorage.removeItem(CLAVE_TOKEN)
    sessionStorage.removeItem(CLAVE_TOKEN)
    if (token) (sesionRecordada() ? localStorage : sessionStorage).setItem(CLAVE_TOKEN, token)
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

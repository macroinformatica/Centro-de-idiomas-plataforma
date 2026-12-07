import { api } from './api'

// Descarga un archivo del backend enviando el token de sesión (ej. el Excel de asistencia)
export async function descargarArchivo(url: string, params?: Record<string, unknown>, nombrePorDefecto = 'archivo') {
  const respuesta = await api.get<Blob>(url, { params, responseType: 'blob' })
  const disposicion = String(respuesta.headers['content-disposition'] ?? '')
  const nombre = /filename="([^"]+)"/.exec(disposicion)?.[1] ?? nombrePorDefecto
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(respuesta.data)
  enlace.download = nombre
  enlace.click()
  URL.revokeObjectURL(enlace.href)
}

// Enlace público a archivos subidos (tareas, entregas)
export const urlArchivo = (carpeta: string, nombre: string) => `/api/archivos/${carpeta}/${encodeURIComponent(nombre)}`

// Abre un PDF del backend en otra pestaña (para ver o imprimir).
// La pestaña se abre antes de pedir el archivo para que el navegador no la bloquee.
export async function abrirPdf(url: string, params?: Record<string, unknown>) {
  const ventana = window.open('', '_blank')
  try {
    const respuesta = await api.get<Blob>(url, { params, responseType: 'blob' })
    const enlace = URL.createObjectURL(respuesta.data)
    if (ventana) ventana.location.href = enlace
    else window.location.href = enlace
    setTimeout(() => URL.revokeObjectURL(enlace), 60_000)
  } catch (error) {
    ventana?.close()
    throw await errorDeBlob(error)
  }
}

// Con responseType 'blob' el error del backend también llega como Blob: se convierte a texto
async function errorDeBlob(error: unknown) {
  const datos = (error as { response?: { data?: unknown } })?.response?.data
  if (datos instanceof Blob) {
    try {
      const json = JSON.parse(await datos.text()) as { message?: string | string[] }
      ;(error as { response: { data: unknown } }).response.data = json
    } catch {
      /* no era JSON */
    }
  }
  return error
}

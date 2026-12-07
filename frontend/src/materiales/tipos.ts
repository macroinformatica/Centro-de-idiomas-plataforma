import { CirclePlay, FileSpreadsheet, FileText, Headphones, Image, Link2, Presentation } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FORMATOS_AUDIO } from '../academico/tareas'

export interface Material {
  idMaterial: number
  titulo: string
  descripcion: string | null
  tipo: 'ARCHIVO' | 'ENLACE'
  archivo: string | null
  peso: number | null
  enlace: string | null
  visible: boolean
  creado: string
}

export const MAXIMO_MB = 20
export const FORMATOS_MATERIAL = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  ...FORMATOS_AUDIO,
]

export type Clase = 'pdf' | 'documento' | 'presentacion' | 'hoja' | 'imagen' | 'audio' | 'youtube' | 'enlace'

const extension = (nombre: string) => nombre.slice(nombre.lastIndexOf('.')).toLowerCase()

// ID del video si el enlace es de YouTube (watch?v=, youtu.be/, shorts/, embed/, live/)
export function idYoutube(enlace: string): string | null {
  try {
    const url = new URL(enlace)
    const host = url.hostname.replace(/^(www\.|m\.)/, '')
    if (host === 'youtu.be') return url.pathname.slice(1).split('/')[0] || null
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.searchParams.get('v')) return url.searchParams.get('v')
      const m = /^\/(shorts|embed|live)\/([\w-]{6,})/.exec(url.pathname)
      return m?.[2] ?? null
    }
  } catch {
    /* enlace inválido */
  }
  return null
}

export function clasificar(m: Pick<Material, 'tipo' | 'archivo' | 'enlace'>): Clase {
  if (m.tipo === 'ENLACE') return m.enlace && idYoutube(m.enlace) ? 'youtube' : 'enlace'
  const ext = extension(m.archivo ?? '')
  if (ext === '.pdf') return 'pdf'
  if (['.ppt', '.pptx'].includes(ext)) return 'presentacion'
  if (['.xls', '.xlsx'].includes(ext)) return 'hoja'
  if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) return 'imagen'
  if (FORMATOS_AUDIO.includes(ext)) return 'audio'
  return 'documento'
}

export const ESTILO: Record<Clase, { icono: LucideIcon; nombre: string; color: string }> = {
  pdf: { icono: FileText, nombre: 'PDF', color: 'bg-red-50 text-red-700' },
  documento: {
    icono: FileText,
    nombre: 'Documento',
    color: 'bg-sky-50 text-sky-700',
  },
  presentacion: {
    icono: Presentation,
    nombre: 'Presentación',
    color: 'bg-orange-50 text-orange-700',
  },
  hoja: {
    icono: FileSpreadsheet,
    nombre: 'Hoja de cálculo',
    color: 'bg-emerald-50 text-emerald-700',
  },
  imagen: {
    icono: Image,
    nombre: 'Imagen',
    color: 'bg-violet-50 text-violet-700',
  },
  audio: {
    icono: Headphones,
    nombre: 'Audio',
    color: 'bg-amber-50 text-amber-700',
  },
  youtube: {
    icono: CirclePlay,
    nombre: 'Video de YouTube',
    color: 'bg-red-50 text-red-700',
  },
  enlace: { icono: Link2, nombre: 'Enlace', color: 'bg-niebla text-pino' },
}

// 1362 → "2 KB", 1_300_000 → "1.2 MB"
export const pesoTexto = (bytes: number | null) =>
  bytes === null ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

export const dominio = (enlace: string) => {
  try {
    return new URL(enlace).hostname.replace(/^www\./, '')
  } catch {
    return enlace
  }
}

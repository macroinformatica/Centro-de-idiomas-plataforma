import { useState } from 'react'
import type { ReactNode } from 'react'
import { CirclePlay, Download, ExternalLink, EyeOff } from 'lucide-react'
import { urlArchivo } from '../lib/descargar'
import { nombreVisible } from '../academico/tareas'
import { clasificar, dominio, ESTILO, idYoutube, pesoTexto } from './tipos'
import type { Material } from './tipos'

const boton = 'inline-flex items-center gap-1.5 rounded-lg border border-borde bg-white px-3 py-1.5 text-sm font-bold hover:bg-niebla'

// Un material: ícono, título y la forma de verlo según su tipo
// (audio y YouTube se reproducen aquí mismo; documentos se abren o descargan)
export default function TarjetaMaterial({ m, acciones }: { m: Material; acciones?: ReactNode }) {
  const clase = clasificar(m)
  const estilo = ESTILO[clase]
  const url = m.archivo ? urlArchivo('materiales', m.archivo) : (m.enlace ?? '#')
  const video = clase === 'youtube' && m.enlace ? idYoutube(m.enlace) : null
  const [verVideo, setVerVideo] = useState(false)
  const detalle =
    m.tipo === 'ENLACE'
      ? clase === 'youtube'
        ? estilo.nombre
        : dominio(m.enlace ?? '')
      : `${estilo.nombre}${m.peso ? ` · ${pesoTexto(m.peso)}` : ''}`

  return (
    <li className={`p-4 ${m.visible ? '' : 'bg-niebla/50'}`}>
      <div className="flex gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${estilo.color}`}>
          <estilo.icono size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="font-bold break-words">{m.titulo}</p>
              <p className="text-sm text-pino-suave">
                {detalle}
                {!m.visible && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-bold text-pino-suave ring-1 ring-borde">
                    <EyeOff size={12} /> Oculto para los alumnos
                  </span>
                )}
              </p>
            </div>
            {acciones}
          </div>
          {m.descripcion && <p className="mt-1.5 text-[15px] break-words whitespace-pre-line">{m.descripcion}</p>}

          {/* Cómo verlo */}
          <div className="mt-3">
            {clase === 'audio' && <audio controls preload="none" src={url} className="w-full max-w-lg" aria-label={`Escuchar ${m.titulo}`} />}

            {clase === 'imagen' && (
              <a href={url} target="_blank" rel="noreferrer" className="block w-fit">
                <img src={url} alt={m.titulo} loading="lazy" className="max-h-56 rounded-lg border border-borde object-contain" />
              </a>
            )}

            {video &&
              (verVideo ? (
                <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-lg bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video}?autoplay=1&rel=0`}
                    title={m.titulo}
                    allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="size-full"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setVerVideo(true)}
                  className="group relative block aspect-video w-full max-w-sm overflow-hidden rounded-lg bg-pino"
                  aria-label={`Ver el video ${m.titulo}`}
                >
                  <img
                    src={`https://i.ytimg.com/vi/${video}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                    className="size-full object-cover opacity-90"
                  />
                  <span className="absolute inset-0 grid place-items-center">
                    <CirclePlay size={54} className="text-white drop-shadow transition-transform group-hover:scale-110" />
                  </span>
                </button>
              ))}

            <div className={`flex flex-wrap gap-2 ${clase === 'audio' || clase === 'imagen' || video ? 'mt-2' : ''}`}>
              {m.tipo === 'ENLACE' ? (
                <a href={url} target="_blank" rel="noreferrer" className={boton}>
                  <ExternalLink size={15} /> {video ? 'Abrir en YouTube' : 'Abrir enlace'}
                </a>
              ) : (
                <>
                  {(clase === 'pdf' || clase === 'imagen') && (
                    <a href={url} target="_blank" rel="noreferrer" className={boton}>
                      <ExternalLink size={15} /> Abrir
                    </a>
                  )}
                  <a href={url} download={m.archivo ? nombreVisible(m.archivo) : undefined} className={boton}>
                    <Download size={15} /> Descargar
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

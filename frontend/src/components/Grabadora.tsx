import { useEffect, useRef, useState } from 'react'
import { Mic, RotateCcw, Square, Upload } from 'lucide-react'
import { esAudio, FORMATOS_AUDIO } from '../academico/tareas'

const MAX_SEGUNDOS = 5 * 60
const MAX_BYTES = 10 * 1024 * 1024

// Formato que entiende este navegador: Chrome/Android → webm, iPhone/Safari → mp4 (m4a)
const TIPOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
const elegirTipo = () => TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
const extensionDe = (mime: string) => (mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm')
const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// El micrófono solo funciona en https:// o en localhost (regla de los navegadores)
const sePuedeGrabar = () =>
  typeof window !== 'undefined' && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined'

interface Props {
  onCambio: (archivo: File | null) => void
  onError: (mensaje: string) => void
  texto?: string // lo que dice debajo del micrófono
  compacta?: boolean // versión más baja, para usarla dentro de un formulario
}

// Graba la voz del alumno desde el navegador (celular o PC), o le deja subir un audio
export default function Grabadora({ onCambio, onError, texto = 'Toca para grabar tu respuesta', compacta = false }: Props) {
  const [estado, setEstado] = useState<'listo' | 'pidiendo' | 'grabando' | 'grabado'>('listo')
  const [segundos, setSegundos] = useState(0)
  const [audio, setAudio] = useState<{
    url: string
    archivo: File
    duracion: number | null
  } | null>(null)
  const [puedeGrabar] = useState(sePuedeGrabar)
  const grabador = useRef<MediaRecorder | null>(null)
  const flujo = useRef<MediaStream | null>(null)
  const partes = useRef<Blob[]>([])
  const inicio = useRef(0)

  // Reloj mientras graba; a los 5 minutos se detiene solo
  useEffect(() => {
    if (estado !== 'grabando') return
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - inicio.current) / 1000)
      setSegundos(Math.min(s, MAX_SEGUNDOS))
      if (s >= MAX_SEGUNDOS && grabador.current?.state === 'recording') grabador.current.stop()
    }, 250)
    return () => clearInterval(t)
  }, [estado])

  // Al salir de la página se apaga el micrófono
  useEffect(
    () => () => {
      flujo.current?.getTracks().forEach((t) => t.stop())
    },
    [],
  )

  // Libera la grabación anterior de la memoria
  useEffect(() => {
    if (!audio) return
    return () => URL.revokeObjectURL(audio.url)
  }, [audio])

  function usar(archivo: File, duracion: number | null) {
    setAudio({ url: URL.createObjectURL(archivo), archivo, duracion })
    setEstado('grabado')
    onCambio(archivo)
  }

  async function grabar() {
    onError('')
    setEstado('pidiendo')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      flujo.current = stream
      const tipo = elegirTipo()
      const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 64_000 } : undefined)
      partes.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size) partes.current.push(e.data)
      }
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        flujo.current = null
        const mime = (rec.mimeType || tipo || 'audio/webm').split(';')[0]
        const blob = new Blob(partes.current, { type: mime })
        const duracion = Math.round((Date.now() - inicio.current) / 1000)
        if (blob.size === 0) {
          setEstado('listo')
          return onError('No se grabó nada. Revisa tu micrófono e inténtalo otra vez.')
        }
        if (blob.size > MAX_BYTES) {
          setEstado('listo')
          return onError('La grabación pesa más de 10 MB. Graba un audio más corto.')
        }
        usar(new File([blob], `grabacion.${extensionDe(mime)}`, { type: mime }), Math.min(duracion, MAX_SEGUNDOS))
      }
      grabador.current = rec
      rec.start(1000)
      inicio.current = Date.now()
      setSegundos(0)
      setEstado('grabando')
    } catch (err) {
      setEstado('listo')
      const nombre = err instanceof DOMException ? err.name : ''
      onError(
        nombre === 'NotAllowedError'
          ? 'No diste permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones y vuelve a intentarlo.'
          : nombre === 'NotFoundError'
            ? 'No encontramos un micrófono en este equipo. Puedes subir un audio grabado con tu celular.'
            : 'No se pudo usar el micrófono. Puedes subir un audio grabado con tu celular.',
      )
    }
  }

  function detener() {
    if (grabador.current?.state === 'recording') grabador.current.stop()
  }

  function deNuevo() {
    setAudio(null)
    setEstado('listo')
    onCambio(null)
  }

  function subir(f: File | undefined) {
    onError('')
    if (!f) return
    if (!esAudio(f.name)) return onError('Ese archivo no es un audio. Sube un MP3, M4A, OGG, WAV o WEBM.')
    if (f.size > MAX_BYTES) return onError(`El audio pesa ${(f.size / 1024 / 1024).toFixed(1)} MB; el máximo es 10 MB.`)
    usar(f, null)
  }

  if (estado === 'grabado' && audio) {
    return (
      <div className="rounded-xl border border-verde bg-menta/40 p-4">
        <p className="text-sm font-bold text-verde-oscuro">
          {audio.archivo.name.startsWith('grabacion.') ? 'Tu grabación' : audio.archivo.name}
          <span className="font-semibold text-pino-suave">
            {' '}
            · {audio.duracion !== null ? `${reloj(audio.duracion)} · ` : ''}
            {Math.max(1, Math.ceil(audio.archivo.size / 1024))} KB
          </span>
        </p>
        <audio controls src={audio.url} className="mt-2 w-full" aria-label="Escuchar tu grabación" />
        <button
          type="button"
          onClick={deNuevo}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-bold text-pino-suave hover:bg-white hover:text-pino"
        >
          <RotateCcw size={15} /> Grabar de nuevo
        </button>
      </div>
    )
  }

  return (
    <div className={`rounded-xl border-2 border-dashed border-borde px-4 text-center ${compacta ? 'py-4' : 'py-6'}`}>
      {estado === 'grabando' ? (
        <div className="flex flex-col items-center gap-3">
          <p className="flex items-center gap-2 text-2xl font-extrabold tabular-nums" aria-live="polite">
            <span className="size-3 animate-pulse rounded-full bg-error" aria-hidden />
            {reloj(segundos)}
            <span className="text-base font-semibold text-pino-suave">/ {reloj(MAX_SEGUNDOS)}</span>
          </p>
          <button
            type="button"
            onClick={detener}
            className="inline-flex items-center gap-2 rounded-full bg-error px-6 py-3 font-bold text-white hover:brightness-95"
          >
            <Square size={16} fill="currentColor" /> Detener
          </button>
          <p className="text-sm text-pino-suave">Habla cerca del micrófono. Podrás escucharte antes de enviar.</p>
        </div>
      ) : puedeGrabar ? (
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={grabar}
            disabled={estado === 'pidiendo'}
            aria-label="Empezar a grabar"
            className={`grid place-items-center rounded-full bg-verde text-white shadow-sm transition-colors hover:bg-verde-oscuro disabled:opacity-60 ${compacta ? 'size-12' : 'size-16'}`}
          >
            <Mic size={28} />
          </button>
          <span className="font-bold">{estado === 'pidiendo' ? 'Permite el uso del micrófono…' : texto}</span>
          <span className="text-sm text-pino-suave">Hasta 5 minutos</span>
        </div>
      ) : (
        <p className="mx-auto max-w-sm text-sm text-pino-suave">
          Para grabar aquí, el sistema debe abrirse con <b>https://</b>. Mientras tanto, graba con la app de notas de voz de tu celular y súbela.
        </p>
      )}

      {estado !== 'grabando' && (
        <label className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-bold hover:bg-niebla">
          <Upload size={15} /> {puedeGrabar ? 'O sube un audio' : 'Subir audio'}
          <input
            type="file"
            accept={['audio/*', ...FORMATOS_AUDIO].join(',')}
            className="sr-only"
            onChange={(e) => {
              subir(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      )}
    </div>
  )
}

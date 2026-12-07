import { useState } from 'react'
import { Check, Copy, KeyRound, MessageCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { useEmpresa } from '../lib/empresa'
import { enlaceWhatsApp, numeroWhatsApp, primerNombre } from '../lib/whatsapp'
import Modal from './Modal'
import { Aviso, Boton } from './ui'

interface Enlace {
  url: string
  vence: string
  nombre: string
  telefono: string | null
}

// Secretaría genera un enlace para que la persona cree una nueva contraseña
// y se lo manda por WhatsApp o lo copia. endpoint: "/estudiantes/6/enlace-clave", etc.
export default function EnlaceClave({ endpoint, nombre, onCerrar }: { endpoint: string; nombre: string; onCerrar: () => void }) {
  const [enlace, setEnlace] = useState<Enlace | null>(null)
  const [error, setError] = useState('')
  const [generando, setGenerando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const empresa = useEmpresa()

  async function generar() {
    setError('')
    setGenerando(true)
    try {
      const { data } = await api.post<Enlace>(endpoint)
      setEnlace(data)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGenerando(false)
    }
  }

  async function copiar() {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace.url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setError('No se pudo copiar. Selecciona el enlace y cópialo a mano.')
    }
  }

  const numero = numeroWhatsApp(enlace?.telefono)
  const mensaje = enlace
    ? `Hola ${primerNombre(enlace.nombre)}, para crear tu nueva contraseña del sistema de ${empresa.nombre} entra a este enlace (vence en ${enlace.vence}): ${enlace.url}`
    : ''

  return (
    <Modal titulo="Nueva contraseña" abierto onCerrar={onCerrar}>
      <div className="space-y-4">
        {error && <Aviso texto={error} />}
        {!enlace ? (
          <>
            <p className="text-pino-suave">
              Se generará un enlace para que <strong className="text-pino">{nombre}</strong> cree una nueva contraseña. Sirve una
              sola vez y vence en 24 horas. Úsalo si la olvidó o si su cuenta quedó bloqueada.
            </p>
            <div className="flex justify-end gap-2">
              <Boton variante="secundario" onClick={onCerrar}>
                Cancelar
              </Boton>
              <Boton onClick={generar} cargando={generando}>
                <KeyRound size={17} /> Generar enlace
              </Boton>
            </div>
          </>
        ) : (
          <>
            <p className="text-pino-suave">Envíale este enlace. Vence en {enlace.vence}.</p>
            <input
              readOnly
              value={enlace.url}
              onFocus={(e) => e.target.select()}
              aria-label="Enlace para crear la nueva contraseña"
              className="w-full rounded-lg border border-borde bg-niebla px-3 py-2.5 text-sm"
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Boton variante="secundario" onClick={copiar}>
                {copiado ? <Check size={17} /> : <Copy size={17} />} {copiado ? 'Copiado' : 'Copiar enlace'}
              </Boton>
              {numero ? (
                <a
                  href={enlaceWhatsApp(numero, mensaje)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#25d366] px-4 py-2.5 font-bold text-white hover:brightness-95"
                >
                  <MessageCircle size={17} /> Enviar por WhatsApp
                </a>
              ) : (
                <span className="self-center text-sm text-pino-suave">No tiene celular registrado para WhatsApp.</span>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

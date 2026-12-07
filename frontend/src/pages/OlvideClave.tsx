import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, MailCheck, MessageCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso, Boton, Campo } from '../components/ui'
import PantallaSimple from '../components/PantallaSimple'

// "Olvidé mi contraseña": envía un enlace al correo registrado
export default function OlvideClave() {
  const [nroDoc, setNroDoc] = useState('')
  const [resultado, setResultado] = useState<'correo' | 'secretaria' | null>(null)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const { data } = await api.post<{ correo: boolean }>('/auth/recuperar', { nroDoc: nroDoc.trim() })
      setResultado(data.correo ? 'correo' : 'secretaria')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PantallaSimple>
      <Link to="/login" className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> Volver a iniciar sesión
      </Link>

      {resultado === 'correo' ? (
        <div className="mt-6 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-menta text-verde-oscuro">
            <MailCheck size={24} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Revisa tu correo</h1>
          <p className="mt-2 text-pino-suave">
            Si el documento está registrado y tiene un correo, te enviamos un enlace para crear tu nueva contraseña. Vence en 30
            minutos. Revisa también la carpeta de spam.
          </p>
          <p className="mt-4 text-sm text-pino-suave">¿No tienes correo registrado? Pide el enlace en secretaría.</p>
        </div>
      ) : resultado === 'secretaria' ? (
        <div className="mt-6 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-menta text-verde-oscuro">
            <MessageCircle size={24} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Pide tu enlace en secretaría</h1>
          <p className="mt-2 text-pino-suave">
            Comunícate con secretaría: te enviarán por WhatsApp un enlace para que crees tu nueva contraseña.
          </p>
        </div>
      ) : (
        <form onSubmit={enviar} className="mt-6 space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">¿Olvidaste tu contraseña?</h1>
            <p className="mt-1 text-pino-suave">Escribe tu número de documento y te ayudamos a crear una nueva.</p>
          </div>
          {error && <Aviso texto={error} />}
          <Campo
            id="nroDoc"
            etiqueta="Número de documento"
            inputMode="numeric"
            autoComplete="username"
            maxLength={15}
            value={nroDoc}
            onChange={(e) => setNroDoc(e.target.value)}
            autoFocus
            required
          />
          <Boton type="submit" cargando={enviando} className="w-full py-3">
            Continuar
          </Boton>
        </form>
      )}
    </PantallaSimple>
  )
}

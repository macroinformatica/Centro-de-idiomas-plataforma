import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { mensajeDeError } from '../lib/api'
import { Aviso, Boton, Campo } from '../components/ui'
import Marca from '../components/Marca'

const SALUDOS = ['Hola', 'Hello', 'Bonjour', 'Olá', 'Ciao', 'Hallo']

export default function Login() {
  const { usuario, iniciarSesion } = useAuth()
  const [nroDoc, setNroDoc] = useState('')
  const [password, setPassword] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [indice, setIndice] = useState(0)

  // Cambia el saludo cada 2.6 segundos
  useEffect(() => {
    const id = setInterval(() => setIndice((i) => (i + 1) % SALUDOS.length), 2600)
    return () => clearInterval(id)
  }, [])

  if (usuario) return <Navigate to="/" replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await iniciarSesion(nroDoc.trim(), password)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-menta px-6 py-8 sm:px-12 lg:py-14">
        <Marca tamano="grande" />

        <div className="py-10 lg:py-0">
          <p
            key={indice}
            aria-hidden="true"
            className="animar-saludo text-[clamp(4rem,11vw,9rem)] leading-[0.95] font-extrabold tracking-[-0.04em] text-verde"
          >
            {SALUDOS[indice]}
          </p>
          <p className="mt-6 max-w-sm text-lg leading-relaxed text-pino-suave">
            Gestiona matrículas, grupos, asistencia y pagos desde un solo lugar.
          </p>
        </div>

        <p className="hidden text-sm text-pino-suave lg:block">
          Administradores, docentes y estudiantes ingresan con su número de documento.
        </p>
      </section>

      <section className="flex items-center px-6 py-12 sm:px-12">
        <form onSubmit={enviar} className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Inicia sesión</h1>
            <p className="mt-2 text-pino-suave">Usa el mismo documento y contraseña de siempre.</p>
          </div>

          {error && <Aviso texto={error} />}

          <Campo
            id="nroDoc"
            etiqueta="Número de documento"
            inputMode="numeric"
            autoComplete="username"
            maxLength={15}
            placeholder="Ej. 12345678"
            value={nroDoc}
            onChange={(e) => setNroDoc(e.target.value)}
            required
          />

          <div className="relative">
            <Campo
              id="password"
              etiqueta="Contraseña"
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              className="absolute right-2 bottom-2 rounded-md p-1.5 text-pino-suave"
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {verClave ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <Boton type="submit" cargando={enviando} className="w-full py-3">
            Ingresar
          </Boton>
          <p className="text-center">
            <Link to="/olvide-clave" className="text-sm font-bold text-verde-oscuro hover:underline">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </form>
      </section>
    </div>
  )
}

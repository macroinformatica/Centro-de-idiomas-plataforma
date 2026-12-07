import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router'
import { KeyRound } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Usuario } from '../lib/auth'
import { Aviso, Boton, Campo } from '../components/ui'
import ClaveNueva from '../components/ClaveNueva'
import { claveValida } from '../lib/clave'
import PantallaSimple from '../components/PantallaSimple'

// Primer ingreso (o contraseña puesta por secretaría): debe crear una propia antes de seguir
export default function CambiarClave() {
  const { usuario, renovarSesion, cerrarSesion } = useAuth()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  if (!usuario) return <Navigate to="/login" replace />
  if (!usuario.cambiarClave) return <Navigate to="/" replace />

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (nueva !== confirmar) return setError('La nueva contraseña no coincide en los dos campos.')
    setGuardando(true)
    try {
      const { data } = await api.post<{ token: string; usuario: Usuario }>('/perfil/clave', { actual, nueva })
      renovarSesion(data.token, data.usuario)
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  const nombre = usuario.nombre.split(' ')[0].toLowerCase()

  return (
    <PantallaSimple>
      <span className="grid size-12 place-items-center rounded-full bg-menta text-verde-oscuro">
        <KeyRound size={24} />
      </span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Crea tu contraseña</h1>
      <p className="mt-1 text-pino-suave">
        Hola <span className="capitalize">{nombre}</span>, por seguridad elige una contraseña propia antes de continuar. La
        actual es provisional.
      </p>
      <form onSubmit={guardar} className="mt-6 space-y-5">
        {error && <Aviso texto={error} />}
        <Campo
          id="claveActual"
          etiqueta="Contraseña actual (la que usaste para entrar)"
          type="password"
          autoComplete="current-password"
          value={actual}
          onChange={(e) => setActual(e.target.value)}
          required
        />
        <ClaveNueva valor={nueva} confirmar={confirmar} onValor={setNueva} onConfirmar={setConfirmar} nroDoc={usuario.nroDoc} />
        <Boton type="submit" cargando={guardando} disabled={!claveValida(nueva, usuario.nroDoc) || nueva !== confirmar} className="w-full py-3">
          Guardar y continuar
        </Boton>
        <button type="button" onClick={cerrarSesion} className="w-full text-center text-sm font-bold text-pino-suave hover:text-pino">
          Salir
        </button>
      </form>
    </PantallaSimple>
  )
}

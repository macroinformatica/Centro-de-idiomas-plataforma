import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { CircleCheck, KeyRound, LoaderCircle, ShieldX } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso, Boton } from '../components/ui'
import ClaveNueva from '../components/ClaveNueva'
import { claveValida } from '../lib/clave'
import PantallaSimple from '../components/PantallaSimple'

// Crear nueva contraseña desde el enlace (correo o WhatsApp de secretaría)
export default function Restablecer() {
  const { token = '' } = useParams()
  const [estado, setEstado] = useState<{ valido: boolean; nombre?: string } | null>(null)
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [error, setError] = useState('')
  const [listo, setListo] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let activo = true
    api
      .get<{ valido: boolean; nombre?: string }>(`/auth/restablecer/${encodeURIComponent(token)}`)
      .then(({ data }) => activo && setEstado(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [token])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (nueva !== confirmar) return setError('La nueva contraseña no coincide en los dos campos.')
    setGuardando(true)
    try {
      const { data } = await api.post<{ mensaje: string }>('/auth/restablecer', { token, nueva })
      setListo(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <PantallaSimple>
      {listo ? (
        <div className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-menta text-verde-oscuro">
            <CircleCheck size={26} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Contraseña creada</h1>
          <p className="mt-2 text-pino-suave">{listo}</p>
          <Link to="/login" className="mt-6 inline-flex w-full justify-center rounded-lg bg-verde px-4 py-3 font-bold text-white hover:bg-verde-oscuro">
            Iniciar sesión
          </Link>
        </div>
      ) : !estado ? (
        error ? (
          <Aviso texto={error} />
        ) : (
          <div className="grid place-items-center py-10 text-verde">
            <LoaderCircle className="animate-spin" size={28} />
          </div>
        )
      ) : !estado.valido ? (
        <div className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-error/10 text-error">
            <ShieldX size={26} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Enlace vencido</h1>
          <p className="mt-2 text-pino-suave">Este enlace ya se usó o venció. Pide uno nuevo.</p>
          <Link to="/olvide-clave" className="mt-6 inline-flex w-full justify-center rounded-lg bg-verde px-4 py-3 font-bold text-white hover:bg-verde-oscuro">
            Pedir otro enlace
          </Link>
        </div>
      ) : (
        <>
          <span className="grid size-12 place-items-center rounded-full bg-menta text-verde-oscuro">
            <KeyRound size={24} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Hola {estado.nombre}, crea tu nueva contraseña</h1>
          <form onSubmit={guardar} className="mt-6 space-y-5">
            {error && <Aviso texto={error} />}
            <ClaveNueva valor={nueva} confirmar={confirmar} onValor={setNueva} onConfirmar={setConfirmar} />
            <Boton type="submit" cargando={guardando} disabled={!claveValida(nueva) || nueva !== confirmar} className="w-full py-3">
              Guardar contraseña
            </Boton>
          </form>
        </>
      )}
    </PantallaSimple>
  )
}

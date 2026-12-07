import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { NOMBRE_ROL } from '../lib/menu'
import { Aviso, Boton, Campo } from '../components/ui'
import type { Rol, Usuario } from '../lib/auth'
import ClaveNueva from '../components/ClaveNueva'
import { claveValida } from '../lib/clave'

interface Perfil {
  rol: Rol
  nroDoc: string
  nombre: string
  telefono: string | null
  email: string | null
  direccion: string | null
  especialidad: string | null
}

// Configuración → Mi perfil (para administradores, docentes y estudiantes)
export default function MiPerfil() {
  const { usuario, actualizarUsuario, renovarSesion } = useAuth()
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [form, setForm] = useState({ nombre: '', telefono: '', email: '', direccion: '', especialidad: '' })
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [clave, setClave] = useState({ actual: '', nueva: '', confirmar: '' })
  const [errorClave, setErrorClave] = useState('')
  const [exitoClave, setExitoClave] = useState('')
  const [cambiando, setCambiando] = useState(false)

  function llenar(p: Perfil) {
    setPerfil(p)
    setForm({
      nombre: p.nombre,
      telefono: p.telefono ?? '',
      email: p.email ?? '',
      direccion: p.direccion ?? '',
      especialidad: p.especialidad ?? '',
    })
  }

  useEffect(() => {
    let activo = true
    api
      .get<Perfil>('/perfil')
      .then(({ data }) => activo && llenar(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!perfil) return
    setError('')
    setExito('')
    setGuardando(true)
    // Cada rol solo envía lo que puede cambiar
    const datos =
      perfil.rol === 'ADMINISTRADOR'
        ? { nombre: form.nombre, telefono: form.telefono, email: form.email }
        : perfil.rol === 'DOCENTE'
          ? { telefono: form.telefono, email: form.email, direccion: form.direccion, especialidad: form.especialidad }
          : { telefono: form.telefono, email: form.email, direccion: form.direccion }
    try {
      const { data } = await api.patch<Perfil>('/perfil', datos)
      llenar(data)
      actualizarUsuario({ nombre: data.nombre })
      setExito('Tus datos se guardaron.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarClave(e: FormEvent) {
    e.preventDefault()
    setErrorClave('')
    setExitoClave('')
    if (clave.nueva !== clave.confirmar) return setErrorClave('La nueva contraseña no coincide en los dos campos.')
    setCambiando(true)
    try {
      const { data } = await api.post<{ token: string; usuario: Usuario }>('/perfil/clave', { actual: clave.actual, nueva: clave.nueva })
      renovarSesion(data.token, data.usuario)
      setClave({ actual: '', nueva: '', confirmar: '' })
      setExitoClave('Contraseña actualizada. Úsala la próxima vez que ingreses.')
    } catch (err) {
      setErrorClave(mensajeDeError(err))
    } finally {
      setCambiando(false)
    }
  }

  if (!perfil) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const esAdmin = perfil.rol === 'ADMINISTRADOR'

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Mi perfil</h1>
      <p className="mt-1 text-pino-suave">
        {NOMBRE_ROL[perfil.rol]}. Ingresas con el documento {perfil.nroDoc}.
      </p>

      <form onSubmit={guardar} className="mt-6 space-y-5 rounded-xl border border-borde bg-white p-5 sm:p-6">
        <h2 className="text-lg font-extrabold">Mis datos</h2>
        {error && <Aviso texto={error} />}
        {exito && <Aviso texto={exito} tipo="exito" />}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            {esAdmin ? (
              <Campo id="nombre" etiqueta="Nombre" maxLength={191} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
            ) : (
              <div>
                <p className="mb-1.5 text-sm font-bold">Nombre</p>
                <p className="rounded-lg bg-niebla px-3.5 py-2.5">{perfil.nombre}</p>
                <p className="mt-1.5 text-sm text-pino-suave">Si tu nombre o documento están mal, pide al administrador que los corrija.</p>
              </div>
            )}
          </div>
          <Campo id="telefono" etiqueta="Teléfono" maxLength={15} value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
          <Campo
            id="email"
            etiqueta="Correo"
            type="email"
            maxLength={191}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required={esAdmin}
          />
          {!esAdmin && (
            <div className="sm:col-span-2">
              <Campo id="direccion" etiqueta="Dirección" maxLength={80} value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} />
            </div>
          )}
          {perfil.rol === 'DOCENTE' && (
            <div className="sm:col-span-2">
              <Campo id="especialidad" etiqueta="Especialidad" placeholder="Ej. Inglés" maxLength={80} value={form.especialidad} onChange={(e) => setForm({ ...form, especialidad: e.target.value })} />
            </div>
          )}
        </div>
        <div className="flex justify-end">
          <Boton type="submit" cargando={guardando}>
            Guardar mis datos
          </Boton>
        </div>
      </form>

      <form onSubmit={cambiarClave} className="mt-6 space-y-5 rounded-xl border border-borde bg-white p-5 sm:p-6">
        <h2 className="text-lg font-extrabold">Cambiar contraseña</h2>
        {errorClave && <Aviso texto={errorClave} />}
        {exitoClave && <Aviso texto={exitoClave} tipo="exito" />}
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id="actual" etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={clave.actual} onChange={(e) => setClave({ ...clave, actual: e.target.value })} required />
          <ClaveNueva
            valor={clave.nueva}
            confirmar={clave.confirmar}
            onValor={(nueva) => setClave({ ...clave, nueva })}
            onConfirmar={(confirmar) => setClave({ ...clave, confirmar })}
            nroDoc={usuario?.nroDoc}
          />
        </div>
        <div className="flex justify-end">
          <Boton type="submit" cargando={cambiando} disabled={!claveValida(clave.nueva, usuario?.nroDoc) || clave.nueva !== clave.confirmar}>
            Cambiar contraseña
          </Boton>
        </div>
      </form>
    </div>
  )
}

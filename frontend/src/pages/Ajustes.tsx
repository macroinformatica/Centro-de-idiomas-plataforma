import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ImagePlus, LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { refrescarEmpresa, urlLogo } from '../lib/empresa'
import { Aviso, Boton, Campo } from '../components/ui'

interface Ajustes {
  nombre: string
  direccion: string
  telefono: string
  ruc: string
  correo: string | null
  logo: string | null
}

const VACIO = { nombre: '', direccion: '', telefono: '', ruc: '', correo: '' }

// Configuración → Ajustes: datos de la empresa (salen en los comprobantes y reportes)
export default function AjustesPagina() {
  const [form, setForm] = useState(VACIO)
  const [logoActual, setLogoActual] = useState<string | null>(null)
  const [logoNuevo, setLogoNuevo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const inputLogo = useRef<HTMLInputElement>(null)
  const [logoRoto, setLogoRoto] = useState<string | null>(null)

  useEffect(() => {
    let activo = true
    api
      .get<Ajustes | null>('/ajustes')
      .then(({ data }) => {
        if (!activo || !data) return
        setForm({ nombre: data.nombre, direccion: data.direccion, telefono: data.telefono, ruc: data.ruc, correo: data.correo ?? '' })
        setLogoActual(data.logo)
      })
      .catch((err) => activo && setError(mensajeDeError(err)))
      .finally(() => activo && setCargando(false))
    return () => {
      activo = false
    }
  }, [])

  useEffect(() => {
    if (!vistaPrevia) return
    return () => URL.revokeObjectURL(vistaPrevia)
  }, [vistaPrevia])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(t)
  }, [exito])

  function elegirLogo(archivo: File | undefined) {
    if (!archivo) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) return setError('El logo debe ser JPG, PNG o WEBP.')
    if (archivo.size > 2 * 1024 * 1024) return setError('El logo pesa más de 2 MB.')
    setError('')
    setLogoNuevo(archivo)
    setVistaPrevia(URL.createObjectURL(archivo))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    const datos = new FormData()
    Object.entries(form).forEach(([k, v]) => datos.append(k, v))
    if (logoNuevo) datos.append('logo', logoNuevo)
    try {
      const { data } = await api.put<Ajustes>('/ajustes', datos)
      setLogoActual(data.logo)
      setLogoNuevo(null)
      setVistaPrevia(null)
      await refrescarEmpresa() // actualiza el nombre y logo del menú
      setExito('Datos de la empresa guardados.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  if (cargando) {
    return (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const enServidor = logoActual && logoRoto !== logoActual ? urlLogo(logoActual) : null
  const logo = vistaPrevia ?? enServidor

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-extrabold tracking-tight">Ajustes</h1>
      <p className="mt-1 text-pino-suave">Datos de la empresa. Aparecen en el menú, en las boletas y facturas, y en los reportes.</p>

      <form onSubmit={guardar} className="mt-6 space-y-5 rounded-xl border border-borde bg-white p-5 sm:p-6">
        {error && <Aviso texto={error} />}
        {exito && <Aviso texto={exito} tipo="exito" />}

        <div className="flex items-center gap-4">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-borde bg-niebla">
            {logo ? (
              <img
                src={logo}
                alt="Logo de la empresa"
                onError={() => !vistaPrevia && setLogoRoto(logoActual)}
                className="size-full object-contain"
              />
            ) : (
              <span className="text-xs text-pino-suave">Sin logo</span>
            )}
          </div>
          <div>
            <Boton type="button" variante="secundario" onClick={() => inputLogo.current?.click()}>
              <ImagePlus size={18} /> {logo ? 'Cambiar logo' : 'Subir logo'}
            </Boton>
            <p className="mt-1.5 text-sm text-pino-suave">JPG, PNG o WEBP, hasta 2 MB. Mejor si es cuadrado.</p>
            <input
              ref={inputLogo}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                elegirLogo(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Campo id="nombre" etiqueta="Nombre de la empresa" maxLength={60} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} required />
          </div>
          <Campo id="ruc" etiqueta="RUC" inputMode="numeric" maxLength={11} value={form.ruc} onChange={(e) => setForm({ ...form, ruc: e.target.value.replace(/\D/g, '') })} required />
          <Campo id="telefono" etiqueta="Teléfono" maxLength={15} value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} required />
          <div className="sm:col-span-2">
            <Campo id="direccion" etiqueta="Dirección" maxLength={191} value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} required />
          </div>
          <div className="sm:col-span-2">
            <Campo id="correo" etiqueta="Correo (opcional)" type="email" maxLength={91} value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} />
          </div>
        </div>

        <div className="flex justify-end">
          <Boton type="submit" cargando={guardando}>
            Guardar ajustes
          </Boton>
        </div>
      </form>
    </div>
  )
}

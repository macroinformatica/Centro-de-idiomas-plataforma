import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Aviso } from '../components/ui'
import PanelAdmin from '../panel/PanelAdmin'
import type { DatosAdmin } from '../panel/PanelAdmin'
import PanelDocente from '../panel/PanelDocente'
import type { DatosDocente } from '../panel/PanelDocente'
import PanelEstudiante from '../panel/PanelEstudiante'
import type { DatosEstudiante } from '../panel/PanelEstudiante'

type Panel =
  | { rol: 'ADMINISTRADOR'; datos: DatosAdmin }
  | { rol: 'DOCENTE'; datos: DatosDocente }
  | { rol: 'ESTUDIANTE'; datos: DatosEstudiante }

const fechaLarga = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' })

function saludo() {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
  return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'
}

// Panel de inicio: números y pendientes según el rol
export default function Inicio() {
  const { usuario } = useAuth()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [error, setError] = useState('')
  // fecha y saludo se calculan una vez al abrir la página
  const [{ hoy, hola }] = useState(() => ({ hoy: fechaLarga.format(new Date()), hola: saludo() }))

  useEffect(() => {
    let activo = true
    api
      .get<Panel>('/panel')
      .then(({ data }) => activo && setPanel(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [])

  if (!usuario) return null
  const primerNombre = usuario.nombre.split(' ')[0].toLowerCase()
  const nombre = primerNombre.charAt(0).toUpperCase() + primerNombre.slice(1)

  return (
    <div>
      <p className="text-sm font-semibold text-pino-suave first-letter:uppercase">{hoy}</p>
      <h1 className="mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl">
        {hola}, {nombre}
      </h1>

      <div className="mt-6">
        {error ? (
          <Aviso texto={error} />
        ) : !panel ? (
          <div className="grid place-items-center py-24 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        ) : panel.rol === 'ADMINISTRADOR' ? (
          <PanelAdmin d={panel.datos} />
        ) : panel.rol === 'DOCENTE' ? (
          <PanelDocente d={panel.datos} />
        ) : (
          <PanelEstudiante d={panel.datos} />
        )}
      </div>
    </div>
  )
}

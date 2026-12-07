import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { api } from '../../lib/api'
import TabNotas from '../../academico/TabNotas'
import TabAsistencia from '../../academico/TabAsistencia'
import TabTareas from '../../academico/TabTareas'
import TabExamenes from '../../examenes/TabExamenes'
import TabMaterial from '../../materiales/TabMaterial'

const PESTANAS = [
  { id: 'asistencia', texto: 'Asistencia' },
  { id: 'notas', texto: 'Notas' },
  { id: 'tareas', texto: 'Lecciones y tareas' },
  { id: 'material', texto: 'Material' },
  { id: 'examenes', texto: 'Exámenes' },
] as const

// Docente → un módulo de su grupo, con pestañas (la pestaña queda en la dirección: ?ver=notas)
export default function ModuloDocente() {
  const { id = '', nro = '' } = useParams()
  const [busqueda, setBusqueda] = useSearchParams()
  const pestana = PESTANAS.find((p) => p.id === busqueda.get('ver'))?.id ?? 'asistencia'
  const [grupo, setGrupo] = useState<{ nombreGrupo: string; curso: { nomCur: string } | null } | null>(null)

  useEffect(() => {
    let activo = true
    api
      .get(`/docente/grupos/${id}`)
      .then(({ data }) => activo && setGrupo(data))
      .catch(() => undefined)
    return () => {
      activo = false
    }
  }, [id])

  return (
    <div>
      <Link to={`/mis-grupos/${id}`} className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> {grupo?.nombreGrupo ?? 'Grupo'}
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Módulo {nro}</h1>
      {grupo && <p className="mt-1 text-pino-suave">{grupo.curso?.nomCur}, grupo {grupo.nombreGrupo}.</p>}

      <div role="tablist" aria-label="Secciones del módulo" className="mt-6 flex gap-1 overflow-x-auto border-b border-borde">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setBusqueda({ ver: p.id }, { replace: true })}
            className={`-mb-px border-b-2 px-4 py-2.5 font-bold whitespace-nowrap ${
              pestana === p.id ? 'border-verde text-verde-oscuro' : 'border-transparent text-pino-suave hover:text-pino'
            }`}
          >
            {p.texto}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6">
        {pestana === 'asistencia' && <TabAsistencia idGrupo={id} nroModulo={nro} />}
        {pestana === 'notas' && <TabNotas idGrupo={id} nroModulo={nro} />}
        {pestana === 'tareas' && <TabTareas idGrupo={id} nroModulo={nro} />}
        {pestana === 'material' && <TabMaterial idGrupo={id} nroModulo={nro} />}
        {pestana === 'examenes' && <TabExamenes idGrupo={id} nroModulo={nro} />}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, FileText, LoaderCircle, Mail, Phone, UserRound } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { abrirPdf } from '../../lib/descargar'
import { Aviso } from '../../components/ui'
import NotasPropias from '../../estudiante/NotasPropias'
import AsistenciaPropia from '../../estudiante/AsistenciaPropia'
import TareasPropias from '../../estudiante/TareasPropias'
import ExamenesPropios from '../../examenes/ExamenesPropios'
import MaterialPropio from '../../materiales/MaterialPropio'
import type { MiModulo } from '../../estudiante/tipos'

const PESTANAS = [
  { id: 'notas', texto: 'Notas' },
  { id: 'asistencia', texto: 'Asistencia' },
  { id: 'material', texto: 'Material' },
  { id: 'tareas', texto: 'Tareas' },
  { id: 'examenes', texto: 'Exámenes' },
] as const

// Estudiante → un módulo: mis notas, mi asistencia y mis tareas (detalle_modulo de Laravel)
export default function ModuloEstudiante() {
  const { id = '', nro = '' } = useParams()
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useSearchParams()
  const pestana = PESTANAS.find((p) => p.id === busqueda.get('ver'))?.id ?? 'notas'
  const [datos, setDatos] = useState<{ clave: string; modulo: MiModulo } | null>(null)
  const [error, setError] = useState<{ clave: string; texto: string } | null>(null)
  const [errorPdf, setErrorPdf] = useState('')
  const clave = `${id}-${nro}`

  useEffect(() => {
    let activo = true
    api
      .get<MiModulo>(`/estudiante/grupos/${id}/modulos/${nro}`)
      .then(({ data }) => activo && setDatos({ clave, modulo: data }))
      .catch((err) => activo && setError({ clave, texto: mensajeDeError(err) }))
    return () => {
      activo = false
    }
  }, [id, nro, clave])

  const m = datos?.clave === clave ? datos.modulo : null
  const textoError = error?.clave === clave ? error.texto : ''

  const volver = (
    <Link to="/mis-cursos" className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
      <ChevronLeft size={18} /> Mis cursos
    </Link>
  )

  if (!m) {
    return (
      <div>
        {volver}
        {textoError ? (
          <div className="mt-6">
            <Aviso texto={textoError} />
          </div>
        ) : (
          <div className="grid place-items-center py-24 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )}
      </div>
    )
  }

  const posicion = m.otrosModulos.indexOf(m.nroModulo)
  const anterior = m.otrosModulos[posicion - 1]
  const siguiente = m.otrosModulos[posicion + 1]
  const irA = (n: number) => navegar(`/mis-cursos/${id}/modulos/${n}${pestana === 'notas' ? '' : `?ver=${pestana}`}`)
  const docente = m.grupo.docente

  return (
    <div>
      {volver}

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-bold text-verde-oscuro">{m.grupo.curso?.nomCur}</p>
          <h1 className="text-3xl font-extrabold tracking-tight">Módulo {m.nroModulo}</h1>
          <p className="mt-1 text-pino-suave">Grupo {m.grupo.nombreGrupo}</p>
        </div>

        {m.otrosModulos.length > 1 && (
          <nav aria-label="Cambiar de módulo" className="flex items-center gap-1 self-start sm:self-auto">
            <button
              onClick={() => anterior !== undefined && irA(anterior)}
              disabled={anterior === undefined}
              className="rounded-lg border border-borde bg-white p-2 hover:bg-niebla disabled:opacity-40"
              aria-label="Módulo anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <select
              aria-label="Elegir módulo"
              value={m.nroModulo}
              onChange={(e) => irA(Number(e.target.value))}
              className="rounded-lg border border-borde bg-white px-3 py-2 font-bold focus:border-verde focus:outline-none"
            >
              {m.otrosModulos.map((n) => (
                <option key={n} value={n}>
                  Módulo {n}
                </option>
              ))}
            </select>
            <button
              onClick={() => siguiente !== undefined && irA(siguiente)}
              disabled={siguiente === undefined}
              className="rounded-lg border border-borde bg-white p-2 hover:bg-niebla disabled:opacity-40"
              aria-label="Módulo siguiente"
            >
              <ChevronRight size={18} />
            </button>
          </nav>
        )}
      </div>

      {docente && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-borde bg-white px-4 py-3 text-sm">
          <span className="flex items-center gap-1.5 font-bold">
            <UserRound size={15} className="text-pino-suave" /> {docente.nomDoc}
          </span>
          {docente.email && (
            <a href={`mailto:${docente.email}`} className="flex min-w-0 items-center gap-1.5 text-pino-suave hover:text-verde-oscuro">
              <Mail size={15} className="shrink-0" /> <span className="truncate">{docente.email}</span>
            </a>
          )}
          {docente.telDoc && (
            <a href={`tel:${docente.telDoc}`} className="flex items-center gap-1.5 text-pino-suave hover:text-verde-oscuro">
              <Phone size={15} /> {docente.telDoc}
            </a>
          )}
          <button
            onClick={() => {
              setErrorPdf('')
              abrirPdf(`/estudiante/grupos/${id}/libreta.pdf`).catch((err) => setErrorPdf(mensajeDeError(err)))
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 font-bold hover:bg-niebla sm:ml-auto"
          >
            <FileText size={15} /> Libreta de notas
          </button>
        </div>
      )}
      {errorPdf && (
        <div className="mt-3">
          <Aviso texto={errorPdf} />
        </div>
      )}

      <div role="tablist" aria-label="Secciones del módulo" className="mt-6 flex gap-1 overflow-x-auto border-b border-borde">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setBusqueda(p.id === 'notas' ? {} : { ver: p.id }, { replace: true })}
            className={`-mb-px border-b-2 px-4 py-2.5 font-bold whitespace-nowrap ${
              pestana === p.id ? 'border-verde text-verde-oscuro' : 'border-transparent text-pino-suave hover:text-pino'
            }`}
          >
            {p.texto}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6">
        {pestana === 'notas' && <NotasPropias notas={m.notas} />}
        {pestana === 'asistencia' && <AsistenciaPropia asistencia={m.asistencia} />}
        {pestana === 'material' && <MaterialPropio key={clave} idGrupo={id} nroModulo={nro} />}
        {pestana === 'tareas' && <TareasPropias key={clave} idGrupo={id} nroModulo={nro} />}
        {pestana === 'examenes' && <ExamenesPropios key={clave} idGrupo={id} nroModulo={nro} />}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { BookOpen, ChevronLeft, FileText, KeyRound, LoaderCircle, Plus, Trash2, Wallet } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { tieneCargo } from '../lib/permisos'
import Modal from '../components/Modal'
import Avatar from '../components/Avatar'
import { Aviso, Boton, Selector } from '../components/ui'
import DocumentosMatricula from '../components/DocumentosMatricula'
import EnlaceClave from '../components/EnlaceClave'

interface Estudiante {
  idEstudiante: number
  tipoDoc: string
  nroDoc: string
  nomEst: string
  telEst: string | null
  dirEst: string | null
  generoEst: string | null
  fotoEst: string | null
  f_nacimiento: string | null
  email: string | null
  fecCre: string
}

interface Matricula {
  idMatricula: number
  fecMat: string
  curso: { idCurso: number; nomCur: string } | null
  registradoPor: string | null
  grupos: { idGrupo: number; nombreGrupo: string; docente: string | null }[]
  motivoNoEliminar: string | null
}

interface Ficha {
  estudiante: Estudiante
  matriculas: Matricula[]
}

interface Grupo {
  idGrupo: number
  nombreGrupo: string
  docente: string | null
}

const TIPOS_DOCUMENTO: Record<string, string> = {
  '1': 'DNI',
  '4': 'Carnet de extranjería',
  '7': 'Pasaporte',
  '6': 'RUC',
  '-': 'Varios',
}

// "2023-10-02T15:05:15.000Z" → "02/10/2023"
const fecha = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
// "2023-10-02T15:05:15.000Z" → "02/10/2023, 15:05"
const fechaHora = (iso: string) => `${fecha(iso)}, ${iso.slice(11, 16)}`

// "JORGE RAMIREZ" → "Jorge Ramirez"
const capitalizar = (texto: string) =>
  texto.toLowerCase().replace(/(^|\s)\p{L}/gu, (letra) => letra.toUpperCase())

export default function FichaEstudiante() {
  const esCaja = tieneCargo(useAuth().usuario, 'CAJA')
  const { id } = useParams()
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  // Nueva matrícula
  const [formAbierto, setFormAbierto] = useState(false)
  const [cursos, setCursos] = useState<{ idCurso: number; nomCur: string }[]>([])
  const [idCurso, setIdCurso] = useState('')
  const [grupos, setGrupos] = useState<Grupo[] | null>(null)
  const [idGrupo, setIdGrupo] = useState('')
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Eliminar matrícula
  const [porEliminar, setPorEliminar] = useState<Matricula | null>(null)
  const [documentos, setDocumentos] = useState<Matricula | null>(null)
  const [conEnlace, setConEnlace] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Ficha>(`/estudiantes/${id}/ficha`)
      setFicha(data)
      setError('')
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [id])

  // Carga la ficha al abrir la página
  useEffect(() => {
    let activo = true
    api
      .get<Ficha>(`/estudiantes/${id}/ficha`)
      .then(({ data }) => activo && setFicha(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [id])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(t)
  }, [exito])

  async function abrirMatricular() {
    setIdCurso('')
    setIdGrupo('')
    setGrupos(null)
    setErrorForm('')
    setFormAbierto(true)
    try {
      const { data } = await api.get<{ idCurso: number; nomCur: string }[]>('/cursos/opciones')
      setCursos(data)
    } catch (err) {
      setErrorForm(mensajeDeError(err))
    }
  }

  // Al elegir un curso, se cargan sus grupos (como obtenerGrupo de Laravel)
  async function elegirCurso(valor: string) {
    setIdCurso(valor)
    setIdGrupo('')
    setGrupos(null)
    try {
      const { data } = await api.get<Grupo[]>(`/cursos/${valor}/grupos`)
      setGrupos(data)
      if (data.length === 1) setIdGrupo(String(data[0].idGrupo))
    } catch (err) {
      setErrorForm(mensajeDeError(err))
    }
  }

  async function matricular(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    setGuardando(true)
    try {
      await api.post('/matriculas', {
        idEstudiante: Number(id),
        idCurso: Number(idCurso),
        idGrupo: Number(idGrupo),
      })
      setFormAbierto(false)
      setExito('Matrícula registrada.')
      await cargar()
    } catch (err) {
      setErrorForm(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    if (!porEliminar) return
    setEliminando(true)
    setErrorEliminar('')
    try {
      await api.delete(`/matriculas/${porEliminar.idMatricula}`)
      setPorEliminar(null)
      setExito('Matrícula eliminada.')
      await cargar()
    } catch (err) {
      setErrorEliminar(mensajeDeError(err))
    } finally {
      setEliminando(false)
    }
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  if (error) {
    return (
      <div className="space-y-4">
        <VolverALista />
        <Aviso texto={error} />
      </div>
    )
  }

  if (!ficha) {
    return (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const { estudiante: est, matriculas } = ficha
  const cursosMatriculados = new Set(matriculas.map((m) => m.curso?.idCurso))

  const datos: [string, string | null][] = [
    ['Teléfono', est.telEst],
    ['Correo', est.email],
    ['Dirección', est.dirEst],
    ['Fecha de nacimiento', est.f_nacimiento ? fecha(est.f_nacimiento) : null],
    ['Género', est.generoEst ? capitalizar(est.generoEst) : null],
    ['Registrado el', fecha(est.fecCre)],
  ]

  return (
    <div>
      <VolverALista />

      <div className="mt-4 flex items-center gap-5">
        <Avatar nombre={est.nomEst} foto={est.fotoEst} tamano="grande" />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{est.nomEst}</h1>
          <p className="mt-1 text-pino-suave">
            {TIPOS_DOCUMENTO[est.tipoDoc] ?? 'Documento'} {est.nroDoc}
          </p>
          <button
            hidden={esCaja}
            onClick={() => setConEnlace(true)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 text-sm font-bold hover:bg-niebla"
          >
            <KeyRound size={15} /> Enlace para nueva contraseña
          </button>
        </div>
      </div>

      <dl className="mt-8 grid gap-x-8 gap-y-5 rounded-xl border border-borde bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
        {datos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="min-w-0">
            <dt className="text-sm text-pino-suave">{etiqueta}</dt>
            <dd className={`mt-0.5 truncate font-semibold ${valor ? '' : 'text-pino-suave/50'}`}>
              {valor ?? 'Sin registrar'}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">Matrículas</h2>
          <p className="mt-0.5 text-pino-suave">Los cursos en los que está inscrito y su grupo.</p>
        </div>
        {!esCaja && (
          <Boton onClick={abrirMatricular} className="self-start sm:self-auto">
            <Plus size={18} /> Matricular en un curso
          </Boton>
        )}
      </div>

      {exito && (
        <div className="mt-5">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}

      {matriculas.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center">
          <p className="font-bold">Aún no tiene matrículas.</p>
          <p className="mt-1 text-pino-suave">Matricúlalo en un curso para asignarle un grupo y sus 12 módulos.</p>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {matriculas.map((m) => (
            <li key={m.idMatricula} className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold">{m.curso?.nomCur ?? 'Curso eliminado'}</p>
                {m.grupos.map((g) => (
                  <p key={g.idGrupo} className="mt-0.5 text-pino">
                    Grupo{' '}
                    {esCaja ? (
                      <span className="font-semibold">{g.nombreGrupo}</span>
                    ) : (
                      <Link to={`/grupos/${g.idGrupo}`} className="font-semibold hover:text-verde-oscuro hover:underline">
                        {g.nombreGrupo}
                      </Link>
                    )}
                    {g.docente && <span className="text-pino-suave">, con {g.docente}</span>}
                  </p>
                ))}
                <p className="mt-1 text-sm text-pino-suave">
                  Matriculado el {fechaHora(m.fecMat)}
                  {m.registradoPor && ` por ${m.registradoPor}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  hidden={esCaja}
                  to={`/estudiantes/${est.idEstudiante}/matriculas/${m.idMatricula}/academico`}
                  className="inline-flex items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
                >
                  <BookOpen size={16} /> Notas y módulos
                </Link>
                <Link
                  to={`/estudiantes/${est.idEstudiante}/matriculas/${m.idMatricula}/pagos`}
                  className="inline-flex items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
                >
                  <Wallet size={16} /> Pagos
                </Link>
                <button
                  hidden={esCaja}
                  onClick={() => setDocumentos(m)}
                  className="inline-flex items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
                >
                  <FileText size={16} /> Documentos
                </button>
                <button
                  hidden={esCaja}
                  onClick={() => {
                    setErrorEliminar('')
                    setPorEliminar(m)
                  }}
                  className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                  aria-label={`Eliminar matrícula de ${m.curso?.nomCur ?? 'curso'}`}
                  title="Eliminar matrícula"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal titulo="Matricular en un curso" abierto={formAbierto} onCerrar={cerrarForm}>
        <form onSubmit={matricular} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}

          <Selector
            id="idCurso"
            etiqueta="Curso"
            value={idCurso}
            onChange={(e) => elegirCurso(e.target.value)}
            opciones={cursos.map((c) => ({
              valor: String(c.idCurso),
              texto: cursosMatriculados.has(c.idCurso) ? `${c.nomCur} (ya matriculado)` : c.nomCur,
              deshabilitada: cursosMatriculados.has(c.idCurso),
            }))}
            required
          />

          {idCurso && grupos === null && (
            <p className="flex items-center gap-2 text-sm text-pino-suave">
              <LoaderCircle size={16} className="animate-spin" /> Cargando grupos…
            </p>
          )}

          {grupos && grupos.length === 0 && (
            <Aviso texto="Este curso todavía no tiene grupos. Crea uno antes de matricular." />
          )}

          {grupos && grupos.length > 0 && (
            <Selector
              id="idGrupo"
              etiqueta="Grupo"
              value={idGrupo}
              onChange={(e) => setIdGrupo(e.target.value)}
              opciones={grupos.map((g) => ({
                valor: String(g.idGrupo),
                texto: g.docente ? `${g.nombreGrupo} (docente: ${capitalizar(g.docente)})` : g.nombreGrupo,
              }))}
              required
            />
          )}

          <p className="rounded-xl bg-menta px-4 py-3 text-sm text-verde-oscuro">
            Se crearán los 12 módulos del curso, todos en el grupo elegido.
          </p>

          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando} disabled={!idCurso || !idGrupo}>
              Matricular
            </Boton>
          </div>
        </form>
      </Modal>

      {conEnlace && (
        <EnlaceClave endpoint={`/estudiantes/${est.idEstudiante}/enlace-clave`} nombre={est.nomEst} onCerrar={() => setConEnlace(false)} />
      )}
      {documentos && (
        <DocumentosMatricula
          idMatricula={documentos.idMatricula}
          curso={documentos.curso?.nomCur ?? 'Curso'}
          onCerrar={() => setDocumentos(null)}
        />
      )}

      <Modal titulo="Eliminar matrícula" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
        <div className="space-y-5">
          {porEliminar?.motivoNoEliminar || errorEliminar ? (
            <>
              <Aviso
                texto={errorEliminar || `No se puede eliminar esta matrícula. ${porEliminar?.motivoNoEliminar}`}
              />
              <div className="flex justify-end">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Entendido
                </Boton>
              </div>
            </>
          ) : (
            <>
              <p className="text-pino-suave">
                Se eliminará la matrícula en <strong className="text-pino">{porEliminar?.curso?.nomCur}</strong> junto
                con sus 12 módulos. Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar matrícula
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  )
}

function VolverALista() {
  return (
    <Link
      to="/estudiantes"
      className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
    >
      <ChevronLeft size={18} /> Estudiantes
    </Link>
  )
}

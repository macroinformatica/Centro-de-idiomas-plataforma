import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight, LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'

interface Grupo {
  idGrupo: number
  nombreGrupo: string
  fechCreacionGru: string
  curso: { idCurso: number; nomCur: string } | null
  docente: { idDocente: number; nomDoc: string } | null
  alumnos: number
}

interface Pagina {
  datos: Grupo[]
  total: number
  pagina: number
  porPagina: number
}

interface Opcion {
  valor: string
  texto: string
}

const FORM_VACIO = { nombreGrupo: '', idCurso: '', idDocente: '' }

export default function Grupos() {
  const [resultado, setResultado] = useState<Pagina | null>(null)
  const [buscar, setBuscar] = useState('')
  const [idDocente, setIdDocente] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  // Opciones para los selectores
  const [cursos, setCursos] = useState<Opcion[]>([])
  const [docentes, setDocentes] = useState<Opcion[]>([])

  // Formulario
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Grupo | null>(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Eliminar
  const [porEliminar, setPorEliminar] = useState<Grupo | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina>('/grupos', {
        params: { buscar, pagina, idDocente: idDocente || undefined },
      })
      setResultado(data)
    } catch (err) {
      setErrorLista(mensajeDeError(err))
    } finally {
      setCargando(false)
    }
  }, [buscar, pagina, idDocente])

  useEffect(() => {
    const id = setTimeout(cargar, 300)
    return () => clearTimeout(id)
  }, [cargar])

  // Cursos y docentes para los selectores (se cargan una vez)
  useEffect(() => {
    Promise.all([
      api.get<{ idCurso: number; nomCur: string }[]>('/cursos/opciones'),
      api.get<{ idDocente: number; nomDoc: string }[]>('/docentes/opciones'),
    ])
      .then(([c, d]) => {
        setCursos(c.data.map((x) => ({ valor: String(x.idCurso), texto: x.nomCur })))
        setDocentes(d.data.map((x) => ({ valor: String(x.idDocente), texto: x.nomDoc })))
      })
      .catch((err) => setErrorLista(mensajeDeError(err)))
  }, [])

  useEffect(() => {
    if (!exito) return
    const id = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(id)
  }, [exito])

  function abrirFormulario(grupo: Grupo | null) {
    setEditando(grupo)
    setForm(
      grupo
        ? {
            nombreGrupo: grupo.nombreGrupo,
            idCurso: String(grupo.curso?.idCurso ?? ''),
            idDocente: String(grupo.docente?.idDocente ?? ''),
          }
        : FORM_VACIO,
    )
    setErrorForm('')
    setFormAbierto(true)
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    setGuardando(true)
    const datos = {
      nombreGrupo: form.nombreGrupo,
      idCurso: Number(form.idCurso),
      idDocente: Number(form.idDocente),
    }
    try {
      if (editando) {
        await api.patch(`/grupos/${editando.idGrupo}`, datos)
        setExito('Grupo actualizado.')
      } else {
        await api.post('/grupos', datos)
        setExito('Grupo creado.')
      }
      setFormAbierto(false)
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
      await api.delete(`/grupos/${porEliminar.idGrupo}`)
      setPorEliminar(null)
      setExito('Grupo eliminado.')
      await cargar()
    } catch (err) {
      setErrorEliminar(mensajeDeError(err))
    } finally {
      setEliminando(false)
    }
  }

  const totalPaginas = resultado ? Math.max(1, Math.ceil(resultado.total / resultado.porPagina)) : 1
  const desde = resultado && resultado.total > 0 ? (resultado.pagina - 1) * resultado.porPagina + 1 : 0
  const hasta = resultado ? desde + resultado.datos.length - 1 : 0
  const hayFiltros = buscar !== '' || idDocente !== ''

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Grupos</h1>
          <p className="mt-1 text-pino-suave">Cada grupo es un horario de un curso, a cargo de un docente.</p>
        </div>
        <Boton onClick={() => abrirFormulario(null)} className="self-start sm:self-auto">
          <Plus size={18} /> Nuevo grupo
        </Boton>
      </div>

      {exito && (
        <div className="mt-6">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-borde bg-white">
        <div className="flex flex-col gap-3 border-b border-borde p-4 sm:flex-row">
          <div className="relative flex-1 sm:max-w-sm">
            <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-pino-suave" />
            <input
              type="search"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value)
                setPagina(1)
              }}
              placeholder="Buscar por grupo o curso"
              aria-label="Buscar grupos"
              className="w-full rounded-lg border border-borde bg-niebla py-2 pr-3 pl-10 text-[15px] focus:border-verde focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={idDocente}
            onChange={(e) => {
              setIdDocente(e.target.value)
              setPagina(1)
            }}
            aria-label="Filtrar por docente"
            className="rounded-lg border border-borde bg-niebla px-3 py-2 text-[15px] focus:border-verde focus:bg-white focus:outline-none sm:w-64"
          >
            <option value="">Todos los docentes</option>
            {docentes.map((d) => (
              <option key={d.valor} value={d.valor}>
                {d.texto}
              </option>
            ))}
          </select>
        </div>

        {errorLista ? (
          <div className="p-5">
            <Aviso texto={errorLista} />
          </div>
        ) : cargando && !resultado ? (
          <div className="grid place-items-center py-16 text-verde">
            <LoaderCircle className="animate-spin" size={28} />
          </div>
        ) : resultado && resultado.datos.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="font-bold">{hayFiltros ? 'Ningún grupo coincide con los filtros.' : 'Todavía no hay grupos.'}</p>
            <p className="mt-1 text-pino-suave">
              {hayFiltros ? 'Prueba con otro curso o docente.' : 'Crea el primero con el botón Nuevo grupo.'}
            </p>
          </div>
        ) : (
          <table className={`w-full text-left ${cargando ? 'opacity-60' : ''}`}>
            <thead>
              <tr className="text-sm text-pino-suave">
                <th className="px-5 py-3 font-semibold">Grupo</th>
                <th className="hidden px-5 py-3 font-semibold md:table-cell">Docente</th>
                <th className="hidden px-5 py-3 text-right font-semibold sm:table-cell">Alumnos</th>
                <th className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {resultado?.datos.map((g) => (
                <tr key={g.idGrupo}>
                  <td className="w-full max-w-0 py-3.5 pr-2 pl-4 sm:w-auto sm:max-w-none sm:px-5">
                    <Link
                      to={`/grupos/${g.idGrupo}`}
                      className="block truncate font-bold hover:text-verde-oscuro hover:underline"
                    >
                      {g.nombreGrupo}
                    </Link>
                    <p className="truncate text-sm text-pino-suave">{g.curso?.nomCur}</p>
                    <p className="truncate text-sm text-pino-suave md:hidden">{g.docente?.nomDoc}</p>
                  </td>
                  <td className="hidden px-5 py-3.5 md:table-cell">{g.docente?.nomDoc}</td>
                  <td className="hidden px-5 py-3.5 text-right font-semibold tabular-nums sm:table-cell">
                    {g.alumnos}
                  </td>
                  <td className="py-3.5 pr-3 pl-0 sm:px-5">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => abrirFormulario(g)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Editar ${g.nombreGrupo}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(g)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${g.nombreGrupo}`}
                        title="Eliminar"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {resultado && resultado.total > 0 && (
          <div className="flex items-center justify-between border-t border-borde px-5 py-3 text-sm text-pino-suave">
            <span>
              {desde}–{hasta} de {resultado.total}
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPagina((p) => p - 1)}
                disabled={pagina <= 1}
                className="rounded-lg p-1.5 hover:bg-niebla disabled:opacity-40"
                aria-label="Página anterior"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={() => setPagina((p) => p + 1)}
                disabled={pagina >= totalPaginas}
                className="rounded-lg p-1.5 hover:bg-niebla disabled:opacity-40"
                aria-label="Página siguiente"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal titulo={editando ? 'Editar grupo' : 'Nuevo grupo'} abierto={formAbierto} onCerrar={cerrarForm}>
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}
          <Campo
            id="nombreGrupo"
            etiqueta="Nombre del grupo"
            placeholder="Ej. 2026 LU-MI-VI noche"
            maxLength={60}
            value={form.nombreGrupo}
            onChange={(e) => setForm({ ...form, nombreGrupo: e.target.value })}
            autoFocus
            required
          />
          <Selector
            id="idCurso"
            etiqueta="Curso"
            opciones={cursos}
            value={form.idCurso}
            onChange={(e) => setForm({ ...form, idCurso: e.target.value })}
            required
          />
          <Selector
            id="idDocente"
            etiqueta="Docente"
            opciones={docentes}
            value={form.idDocente}
            onChange={(e) => setForm({ ...form, idDocente: e.target.value })}
            required
          />
          {editando && editando.alumnos > 0 && (
            <p className="rounded-xl bg-niebla px-4 py-3 text-sm text-pino-suave">
              Este grupo ya tiene {editando.alumnos} {editando.alumnos === 1 ? 'alumno' : 'alumnos'}: puedes cambiar
              el nombre o el docente, pero no el curso.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : 'Crear grupo'}
            </Boton>
          </div>
        </form>
      </Modal>

      <Modal titulo="Eliminar grupo" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
        <div className="space-y-5">
          {errorEliminar ? (
            <>
              <Aviso texto={errorEliminar} />
              <div className="flex justify-end">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Entendido
                </Boton>
              </div>
            </>
          ) : (
            <>
              <p className="text-pino-suave">
                Se eliminará el grupo <strong className="text-pino">{porEliminar?.nombreGrupo}</strong>. Esta acción no
                se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar grupo
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'

interface Curso {
  idCurso: number
  nomCur: string
  estadoCur: string
}

interface Pagina {
  datos: Curso[]
  total: number
  pagina: number
  porPagina: number
}

export default function Cursos() {
  const [resultado, setResultado] = useState<Pagina | null>(null)
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  // Formulario (crear / editar)
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Curso | null>(null)
  const [nombre, setNombre] = useState('')
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Confirmación de eliminar
  const [porEliminar, setPorEliminar] = useState<Curso | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina>('/cursos', { params: { buscar, pagina } })
      setResultado(data)
    } catch (err) {
      setErrorLista(mensajeDeError(err))
    } finally {
      setCargando(false)
    }
  }, [buscar, pagina])

  // Espera 300 ms después de escribir antes de buscar
  useEffect(() => {
    const id = setTimeout(cargar, 300)
    return () => clearTimeout(id)
  }, [cargar])

  // El mensaje de éxito desaparece solo
  useEffect(() => {
    if (!exito) return
    const id = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(id)
  }, [exito])

  function abrirNuevo() {
    setEditando(null)
    setNombre('')
    setErrorForm('')
    setFormAbierto(true)
  }

  function abrirEditar(curso: Curso) {
    setEditando(curso)
    setNombre(curso.nomCur)
    setErrorForm('')
    setFormAbierto(true)
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setErrorForm('')
    try {
      if (editando) {
        await api.patch(`/cursos/${editando.idCurso}`, { nomCur: nombre })
        setExito('Curso actualizado.')
      } else {
        await api.post('/cursos', { nomCur: nombre })
        setExito('Curso creado.')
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
      await api.delete(`/cursos/${porEliminar.idCurso}`)
      setPorEliminar(null)
      setExito('Curso eliminado.')
      await cargar()
    } catch (err) {
      setErrorEliminar(mensajeDeError(err))
    } finally {
      setEliminando(false)
    }
  }

  const totalPaginas = resultado ? Math.max(1, Math.ceil(resultado.total / resultado.porPagina)) : 1
  const desde = resultado && resultado.total > 0 ? (resultado.pagina - 1) * resultado.porPagina + 1 : 0
  const hasta = resultado ? desde + resultado.datos.length - (resultado.datos.length ? 1 : 0) : 0

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Cursos</h1>
          <p className="mt-1 text-pino-suave">Los cursos que ofrece el centro. Se eligen al matricular a un estudiante.</p>
        </div>
        <Boton onClick={abrirNuevo} className="self-start sm:self-auto">
          <Plus size={18} /> Nuevo curso
        </Boton>
      </div>

      {exito && (
        <div className="mt-6">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-xl border border-borde bg-white">
        <div className="border-b border-borde p-4">
          <div className="relative max-w-sm">
            <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-pino-suave" />
            <input
              type="search"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value)
                setPagina(1)
              }}
              placeholder="Buscar por nombre"
              aria-label="Buscar cursos"
              className="w-full rounded-lg border border-borde bg-niebla py-2 pr-3 pl-10 text-[15px] focus:border-verde focus:bg-white focus:outline-none"
            />
          </div>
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
            <p className="font-bold">{buscar ? 'Ningún curso coincide con la búsqueda.' : 'Todavía no hay cursos.'}</p>
            <p className="mt-1 text-pino-suave">
              {buscar ? 'Prueba con otra palabra.' : 'Crea el primero con el botón Nuevo curso.'}
            </p>
          </div>
        ) : (
          <table className={`w-full text-left ${cargando ? 'opacity-60' : ''}`}>
            <thead>
              <tr className="text-sm text-pino-suave">
                <th className="px-5 py-3 font-semibold">Nombre</th>
                <th className="hidden px-5 py-3 font-semibold sm:table-cell">Estado</th>
                <th className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {resultado?.datos.map((curso) => (
                <tr key={curso.idCurso}>
                  <td className="px-5 py-3.5 font-bold">{curso.nomCur}</td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${
                        curso.estadoCur === '1' ? 'bg-menta text-verde-oscuro' : 'bg-niebla text-pino-suave'
                      }`}
                    >
                      {curso.estadoCur === '1' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => abrirEditar(curso)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Editar ${curso.nomCur}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(curso)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${curso.nomCur}`}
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

      <Modal titulo={editando ? 'Editar curso' : 'Nuevo curso'} abierto={formAbierto} onCerrar={cerrarForm}>
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}
          <Campo
            id="nomCur"
            etiqueta="Nombre del curso"
            placeholder="Ej. Inglés básico"
            maxLength={250}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoFocus
            required
          />
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : 'Crear curso'}
            </Boton>
          </div>
        </form>
      </Modal>

      <Modal titulo="Eliminar curso" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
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
                Se eliminará <strong className="text-pino">{porEliminar?.nomCur}</strong>. Esta acción no se puede
                deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar curso
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronLeft, ChevronRight, KeyRound, LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import EnlaceClave from '../components/EnlaceClave'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'

interface Docente {
  idDocente: number
  nroDoc: string
  nomDoc: string
  telDoc: string | null
  dirDoc: string | null
  espDoc: string | null
  email: string | null
}

interface Pagina {
  datos: Docente[]
  total: number
  pagina: number
  porPagina: number
}

const FORM_VACIO = {
  nroDoc: '',
  nomDoc: '',
  telDoc: '',
  dirDoc: '',
  espDoc: '',
  email: '',
  password: '',
  confirmar: '',
}

type Formulario = typeof FORM_VACIO

export default function Docentes() {
  const [conEnlace, setConEnlace] = useState<Docente | null>(null)
  const [resultado, setResultado] = useState<Pagina | null>(null)
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  // Formulario (crear / editar)
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Docente | null>(null)
  const [form, setForm] = useState<Formulario>(FORM_VACIO)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Confirmación de eliminar
  const [porEliminar, setPorEliminar] = useState<Docente | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina>('/docentes', { params: { buscar, pagina } })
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

  // Actualiza un campo del formulario
  function cambiar(campo: keyof Formulario, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  function abrirNuevo() {
    setEditando(null)
    setForm(FORM_VACIO)
    setErrorForm('')
    setFormAbierto(true)
  }

  function abrirEditar(docente: Docente) {
    setEditando(docente)
    setForm({
      nroDoc: docente.nroDoc,
      nomDoc: docente.nomDoc,
      telDoc: docente.telDoc ?? '',
      dirDoc: docente.dirDoc ?? '',
      espDoc: docente.espDoc ?? '',
      email: docente.email ?? '',
      password: '',
      confirmar: '',
    })
    setErrorForm('')
    setFormAbierto(true)
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')

    if (editando && form.password !== form.confirmar) {
      setErrorForm('Las contraseñas no coinciden. Escríbelas otra vez.')
      return
    }

    const { confirmar: _confirmar, ...datos } = form
    setGuardando(true)
    try {
      if (editando) {
        await api.patch(`/docentes/${editando.idDocente}`, datos)
        setExito(`${form.nomDoc} actualizado.`)
      } else {
        await api.post('/docentes', { ...datos, password: undefined })
        setExito(`${form.nomDoc} agregado.`)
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
      await api.delete(`/docentes/${porEliminar.idDocente}`)
      setPorEliminar(null)
      setExito('Docente eliminado.')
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

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Docentes</h1>
          <p className="mt-1 text-pino-suave">Los profesores del centro. Ingresan al sistema con su número de documento.</p>
        </div>
        <Boton onClick={abrirNuevo} className="self-start sm:self-auto">
          <Plus size={18} /> Nuevo docente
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
              placeholder="Buscar por nombre o documento"
              aria-label="Buscar docentes"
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
            <p className="font-bold">{buscar ? 'Ningún docente coincide con la búsqueda.' : 'Todavía no hay docentes.'}</p>
            <p className="mt-1 text-pino-suave">
              {buscar ? 'Prueba con otro nombre o documento.' : 'Agrega el primero con el botón Nuevo docente.'}
            </p>
          </div>
        ) : (
          <table className={`w-full text-left ${cargando ? 'opacity-60' : ''}`}>
            <thead>
              <tr className="text-sm text-pino-suave">
                <th className="px-5 py-3 font-semibold">Docente</th>
                <th className="hidden px-5 py-3 font-semibold sm:table-cell">Teléfono</th>
                <th className="hidden px-5 py-3 font-semibold md:table-cell">Especialidad</th>
                <th className="hidden px-5 py-3 font-semibold lg:table-cell">Correo</th>
                <th className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {resultado?.datos.map((d) => (
                <tr key={d.idDocente}>
                  <td className="w-full max-w-0 py-3.5 pr-2 pl-4 sm:w-auto sm:max-w-none sm:px-5">
                    <p className="truncate font-bold">{d.nomDoc}</p>
                    <p className="text-sm text-pino-suave">Doc. {d.nroDoc}</p>
                  </td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">{d.telDoc ?? <Vacio />}</td>
                  <td className="hidden px-5 py-3.5 md:table-cell">{d.espDoc ?? <Vacio />}</td>
                  <td className="hidden max-w-56 truncate px-5 py-3.5 lg:table-cell">{d.email ?? <Vacio />}</td>
                  <td className="py-3.5 pr-3 pl-0 sm:px-5">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => setConEnlace(d)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Enlace de nueva contraseña para ${d.nomDoc}`}
                        title="Enlace para nueva contraseña"
                      >
                        <KeyRound size={17} />
                      </button>
                      <button
                        onClick={() => abrirEditar(d)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Editar ${d.nomDoc}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(d)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${d.nomDoc}`}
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

      <Modal
        titulo={editando ? 'Editar docente' : 'Nuevo docente'}
        abierto={formAbierto}
        onCerrar={cerrarForm}
        ancho="grande"
      >
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="nroDoc"
              etiqueta="Número de documento"
              inputMode="numeric"
              maxLength={15}
              value={form.nroDoc}
              onChange={(e) => cambiar('nroDoc', e.target.value)}
              autoFocus
              required
            />
            <Campo
              id="nomDoc"
              etiqueta="Nombre completo"
              maxLength={191}
              value={form.nomDoc}
              onChange={(e) => cambiar('nomDoc', e.target.value)}
              required
            />
            <Campo
              id="telDoc"
              etiqueta="Teléfono (opcional)"
              inputMode="tel"
              maxLength={15}
              value={form.telDoc}
              onChange={(e) => cambiar('telDoc', e.target.value)}
            />
            <Campo
              id="espDoc"
              etiqueta="Especialidad (opcional)"
              placeholder="Ej. Inglés"
              maxLength={80}
              value={form.espDoc}
              onChange={(e) => cambiar('espDoc', e.target.value)}
            />
            <div className="sm:col-span-2">
              <Campo
                id="dirDoc"
                etiqueta="Dirección (opcional)"
                maxLength={80}
                value={form.dirDoc}
                onChange={(e) => cambiar('dirDoc', e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Campo
                id="email"
                etiqueta="Correo (opcional)"
                type="email"
                maxLength={191}
                value={form.email}
                onChange={(e) => cambiar('email', e.target.value)}
              />
            </div>
          </div>

          {editando ? (
            <fieldset className="rounded-xl bg-niebla p-4">
              <legend className="sr-only">Cambiar contraseña</legend>
              <p className="font-bold">Cambiar contraseña</p>
              <p className="mt-0.5 mb-3 text-sm text-pino-suave">Déjalo vacío para mantener la actual.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo
                  id="password"
                  etiqueta="Nueva contraseña"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => cambiar('password', e.target.value)}
                />
                <Campo
                  id="confirmar"
                  etiqueta="Repite la contraseña"
                  type="password"
                  autoComplete="new-password"
                  value={form.confirmar}
                  onChange={(e) => cambiar('confirmar', e.target.value)}
                />
              </div>
            </fieldset>
          ) : (
            <p className="rounded-xl bg-menta px-4 py-3 text-sm text-verde-oscuro">
              Su contraseña inicial será su número de documento. Podrá cambiarla después.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : 'Agregar docente'}
            </Boton>
          </div>
        </form>
      </Modal>

      <Modal titulo="Eliminar docente" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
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
                Se eliminará a <strong className="text-pino">{porEliminar?.nomDoc}</strong> y ya no podrá ingresar al
                sistema. Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar docente
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
      {conEnlace && (
        <EnlaceClave endpoint={`/docentes/${conEnlace.idDocente}/enlace-clave`} nombre={conEnlace.nomDoc} onCerrar={() => setConEnlace(null)} />
      )}
    </div>
  )
}

function Vacio() {
  return <span className="text-pino-suave/50">—</span>
}

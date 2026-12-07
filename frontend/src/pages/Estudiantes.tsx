import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { tieneCargo } from '../lib/permisos'
import Modal from '../components/Modal'
import Avatar from '../components/Avatar'
import { Aviso, Boton, Campo, Selector } from '../components/ui'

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

interface Pagina {
  datos: Estudiante[]
  total: number
  pagina: number
  porPagina: number
}

// Mismos tipos de documento que en Laravel
const TIPOS_DOCUMENTO = [
  { valor: '1', texto: 'DNI' },
  { valor: '4', texto: 'Carnet de extranjería' },
  { valor: '7', texto: 'Pasaporte' },
  { valor: '6', texto: 'RUC' },
  { valor: '-', texto: 'Varios' },
]

const GENEROS = [
  { valor: 'MASCULINO', texto: 'Masculino' },
  { valor: 'FEMENINO', texto: 'Femenino' },
]

const nombreTipoDoc = (valor: string) => TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.texto ?? 'Doc.'

// "2023-09-16T00:00:00.000Z" → "16/09/2023"
const formatoFecha = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

const FORM_VACIO = {
  tipoDoc: '1',
  nroDoc: '',
  nomEst: '',
  generoEst: '',
  f_nacimiento: '',
  telEst: '',
  dirEst: '',
  email: '',
  password: '',
  confirmar: '',
}

type Formulario = typeof FORM_VACIO

const MAX_FOTO = 2 * 1024 * 1024

export default function Estudiantes() {
  // Caja solo consulta estudiantes para cobrarles
  const esCaja = tieneCargo(useAuth().usuario, 'CAJA')
  const [resultado, setResultado] = useState<Pagina | null>(null)
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  // Formulario (crear / editar)
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Estudiante | null>(null)
  const [form, setForm] = useState<Formulario>(FORM_VACIO)
  const [foto, setFoto] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)
  const inputFoto = useRef<HTMLInputElement>(null)

  // Confirmación de eliminar
  const [porEliminar, setPorEliminar] = useState<Estudiante | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina>('/estudiantes', { params: { buscar, pagina } })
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

  // Libera la memoria de la vista previa cuando cambia
  useEffect(() => {
    if (!vistaPrevia) return
    return () => URL.revokeObjectURL(vistaPrevia)
  }, [vistaPrevia])

  function cambiar(campo: keyof Formulario, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  function elegirFoto(archivo: File | undefined) {
    if (!archivo) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
      setErrorForm('La foto debe ser JPG, PNG o WEBP.')
      return
    }
    if (archivo.size > MAX_FOTO) {
      setErrorForm('La foto pesa más de 2 MB. Elige una más liviana.')
      return
    }
    setErrorForm('')
    setFoto(archivo)
    setVistaPrevia(URL.createObjectURL(archivo))
  }

  function abrirFormulario(estudiante: Estudiante | null) {
    setEditando(estudiante)
    setForm(
      estudiante
        ? {
            tipoDoc: estudiante.tipoDoc,
            nroDoc: estudiante.nroDoc,
            nomEst: estudiante.nomEst,
            generoEst: estudiante.generoEst ?? '',
            f_nacimiento: estudiante.f_nacimiento?.slice(0, 10) ?? '',
            telEst: estudiante.telEst ?? '',
            dirEst: estudiante.dirEst ?? '',
            email: estudiante.email ?? '',
            password: '',
            confirmar: '',
          }
        : FORM_VACIO,
    )
    setFoto(null)
    setVistaPrevia(null)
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

    // Se envía como formulario (FormData) porque puede llevar foto
    const datos = new FormData()
    const { confirmar: _confirmar, password, ...campos } = form
    Object.entries(campos).forEach(([clave, valor]) => datos.append(clave, valor))
    if (editando && password) datos.append('password', password)
    if (foto) datos.append('foto', foto)

    setGuardando(true)
    try {
      if (editando) {
        await api.patch(`/estudiantes/${editando.idEstudiante}`, datos)
        setExito('Estudiante actualizado.')
      } else {
        await api.post('/estudiantes', datos)
        setExito('Estudiante registrado.')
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
      await api.delete(`/estudiantes/${porEliminar.idEstudiante}`)
      setPorEliminar(null)
      setExito('Estudiante eliminado.')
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
          <h1 className="text-3xl font-extrabold tracking-tight">Estudiantes</h1>
          <p className="mt-1 text-pino-suave">Los alumnos registrados. Ingresan al sistema con su número de documento.</p>
        </div>
        {!esCaja && (
          <Boton onClick={() => abrirFormulario(null)} className="self-start sm:self-auto">
            <Plus size={18} /> Nuevo estudiante
          </Boton>
        )}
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
              aria-label="Buscar estudiantes"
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
            <p className="font-bold">
              {buscar ? 'Ningún estudiante coincide con la búsqueda.' : 'Todavía no hay estudiantes.'}
            </p>
            <p className="mt-1 text-pino-suave">
              {buscar ? 'Prueba con otro nombre o documento.' : 'Registra el primero con el botón Nuevo estudiante.'}
            </p>
          </div>
        ) : (
          <table className={`w-full text-left ${cargando ? 'opacity-60' : ''}`}>
            <thead>
              <tr className="text-sm text-pino-suave">
                <th className="px-5 py-3 font-semibold">Estudiante</th>
                <th className="hidden px-5 py-3 font-semibold sm:table-cell">Teléfono</th>
                <th className="hidden px-5 py-3 font-semibold lg:table-cell">Correo</th>
                <th className="hidden px-5 py-3 font-semibold md:table-cell">Registrado</th>
                <th className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {resultado?.datos.map((e) => (
                <tr key={e.idEstudiante}>
                  <td className="w-full max-w-0 py-3 pr-2 pl-4 sm:w-auto sm:max-w-none sm:px-5">
                    <div className="flex items-center gap-3">
                      <Avatar nombre={e.nomEst} foto={e.fotoEst} />
                      <div className="min-w-0">
                        <Link
                          to={`/estudiantes/${e.idEstudiante}`}
                          className="block truncate font-bold hover:text-verde-oscuro hover:underline"
                        >
                          {e.nomEst}
                        </Link>
                        <p className="text-sm text-pino-suave">
                          {nombreTipoDoc(e.tipoDoc)} {e.nroDoc}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-5 py-3 sm:table-cell">{e.telEst ?? <Vacio />}</td>
                  <td className="hidden max-w-56 truncate px-5 py-3 lg:table-cell">{e.email ?? <Vacio />}</td>
                  <td className="hidden px-5 py-3 md:table-cell">{formatoFecha(e.fecCre)}</td>
                  <td className="py-3 pr-3 pl-0 sm:px-5">
                    <div className={`flex justify-end gap-1 ${esCaja ? 'hidden' : ''}`}>
                      <button
                        onClick={() => abrirFormulario(e)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Editar ${e.nomEst}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(e)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${e.nomEst}`}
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
        titulo={editando ? 'Editar estudiante' : 'Nuevo estudiante'}
        abierto={formAbierto}
        onCerrar={cerrarForm}
        ancho="grande"
      >
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}

          <div className="flex items-center gap-4">
            <Avatar nombre={form.nomEst} foto={editando?.fotoEst} vistaPrevia={vistaPrevia} tamano="grande" />
            <div>
              <Boton type="button" variante="secundario" onClick={() => inputFoto.current?.click()}>
                <ImagePlus size={18} /> {editando?.fotoEst || foto ? 'Cambiar foto' : 'Elegir foto'}
              </Boton>
              <p className="mt-1.5 text-sm text-pino-suave">Opcional. JPG, PNG o WEBP, hasta 2 MB.</p>
              <input
                ref={inputFoto}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(ev) => {
                  elegirFoto(ev.target.files?.[0])
                  ev.target.value = ''
                }}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Selector
              id="tipoDoc"
              etiqueta="Tipo de documento"
              opciones={TIPOS_DOCUMENTO}
              value={form.tipoDoc}
              onChange={(ev) => cambiar('tipoDoc', ev.target.value)}
              required
            />
            <Campo
              id="nroDoc"
              etiqueta="Número de documento"
              maxLength={15}
              value={form.nroDoc}
              onChange={(ev) => cambiar('nroDoc', ev.target.value)}
              required
            />
            <div className="sm:col-span-2">
              <Campo
                id="nomEst"
                etiqueta="Nombre completo"
                maxLength={191}
                value={form.nomEst}
                onChange={(ev) => cambiar('nomEst', ev.target.value.toUpperCase())}
                required
              />
            </div>
            <Selector
              id="generoEst"
              etiqueta="Género"
              opciones={GENEROS}
              value={form.generoEst}
              onChange={(ev) => cambiar('generoEst', ev.target.value)}
              required
            />
            <Campo
              id="f_nacimiento"
              etiqueta="Fecha de nacimiento (opcional)"
              type="date"
              value={form.f_nacimiento}
              onChange={(ev) => cambiar('f_nacimiento', ev.target.value)}
            />
            <Campo
              id="telEst"
              etiqueta="Teléfono (opcional)"
              inputMode="tel"
              maxLength={15}
              value={form.telEst}
              onChange={(ev) => cambiar('telEst', ev.target.value)}
            />
            <Campo
              id="email"
              etiqueta="Correo (opcional)"
              type="email"
              maxLength={191}
              value={form.email}
              onChange={(ev) => cambiar('email', ev.target.value)}
            />
            <div className="sm:col-span-2">
              <Campo
                id="dirEst"
                etiqueta="Dirección (opcional)"
                maxLength={80}
                value={form.dirEst}
                onChange={(ev) => cambiar('dirEst', ev.target.value)}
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
                  onChange={(ev) => cambiar('password', ev.target.value)}
                />
                <Campo
                  id="confirmar"
                  etiqueta="Repite la contraseña"
                  type="password"
                  autoComplete="new-password"
                  value={form.confirmar}
                  onChange={(ev) => cambiar('confirmar', ev.target.value)}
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
              {editando ? 'Guardar cambios' : 'Registrar estudiante'}
            </Boton>
          </div>
        </form>
      </Modal>

      <Modal titulo="Eliminar estudiante" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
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
                Se eliminará a <strong className="text-pino">{porEliminar?.nomEst}</strong> junto con su foto, y ya no
                podrá ingresar al sistema. Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar estudiante
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  )
}

function Vacio() {
  return <span className="text-pino-suave/50">—</span>
}

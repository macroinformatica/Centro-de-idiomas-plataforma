import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronLeft, ChevronRight, FileStack, KeyRound, LoaderCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import EnlaceClave from '../components/EnlaceClave'
import { api, mensajeDeError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Cargo } from '../lib/auth'
import { NOMBRE_CARGO } from '../lib/permisos'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'

interface Serie {
  idSerieDoc: number
  idTipoDoc: string | null
  nombre: string | null
}

interface Usuario {
  id: number
  nroDoc: string
  name: string
  telUse: string | null
  email: string
  estUse: string | null
  tipUse: string
  series: Serie[]
}

const CARGOS: { valor: Cargo; texto: string; detalle: string }[] = [
  { valor: 'ADMINISTRADOR', texto: 'Administrador', detalle: 'Todo el sistema, incluidos usuarios, ajustes e historial.' },
  { valor: 'SECRETARIA', texto: 'Secretaría', detalle: 'Estudiantes, matrículas, grupos, docentes, cursos y cobros. No anula pagos ni ve usuarios ni ajustes.' },
  { valor: 'CAJA', texto: 'Caja', detalle: 'Solo cobros: pagos, créditos, cobranza y cierre de caja.' },
]
const cargoDeUsuario = (t: string): Cargo => (t === 'SECRETARIA' || t === 'CAJA' ? t : 'ADMINISTRADOR')

interface Pagina {
  datos: Usuario[]
  total: number
  pagina: number
  porPagina: number
}

const TIPOS_SERIE = [
  { valor: '03', texto: 'Boleta' },
  { valor: '01', texto: 'Factura' },
  { valor: '07', texto: 'Nota de crédito' },
  { valor: '00', texto: 'Ninguno (interno)' },
]
const nombreTipo = (t: string | null) => TIPOS_SERIE.find((x) => x.valor === t)?.texto ?? 'Otro'
const EJEMPLO_SERIE: Record<string, string> = { '03': 'B001', '01': 'F001', '07': 'BN01', '00': '0000' }

const FORM_VACIO = { nroDoc: '', name: '', telUse: '', email: '', password: '', confirmar: '', tipUse: 'ADMINISTRADOR' as Cargo }

// Acceso → Usuarios: cuentas de administrador, su estado y sus series de comprobantes
export default function Usuarios() {
  const [conEnlace, setConEnlace] = useState<Usuario | null>(null)
  const { usuario: yo } = useAuth()
  const [resultado, setResultado] = useState<Pagina | null>(null)
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<Usuario | null>(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [conSeries, setConSeries] = useState<Usuario | null>(null)
  const [porEliminar, setPorEliminar] = useState<Usuario | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina>('/usuarios', { params: { buscar, pagina } })
      setResultado(data)
      // Mantiene actualizado el usuario del modal de series
      setConSeries((actual) => (actual ? (data.datos.find((u) => u.id === actual.id) ?? actual) : actual))
    } catch (err) {
      setErrorLista(mensajeDeError(err))
    } finally {
      setCargando(false)
    }
  }, [buscar, pagina])

  useEffect(() => {
    const id = setTimeout(cargar, 300)
    return () => clearTimeout(id)
  }, [cargar])

  useEffect(() => {
    if (!exito) return
    const id = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(id)
  }, [exito])

  function abrirFormulario(u: Usuario | null) {
    setEditando(u)
    setForm(u ? { nroDoc: u.nroDoc, name: u.name, telUse: u.telUse ?? '', email: u.email, password: '', confirmar: '', tipUse: cargoDeUsuario(u.tipUse) } : FORM_VACIO)
    setErrorForm('')
    setFormAbierto(true)
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarSeries = useCallback(() => setConSeries(null), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    if (form.password !== form.confirmar) return setErrorForm('Las contraseñas no coinciden.')
    setGuardando(true)
    const { confirmar: _c, ...datos } = form
    try {
      if (editando) {
        await api.patch(`/usuarios/${editando.id}`, datos)
        setExito('Usuario actualizado.')
      } else {
        await api.post('/usuarios', datos)
        setExito('Usuario creado. Ya puede iniciar sesión con su documento.')
      }
      setFormAbierto(false)
      await cargar()
    } catch (err) {
      setErrorForm(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(u: Usuario) {
    try {
      const { data } = await api.patch<Usuario>(`/usuarios/${u.id}/estado`)
      setExito(data.estUse === 'ACTIVO' ? `${u.name} puede volver a ingresar.` : `${u.name} ya no podrá ingresar.`)
      await cargar()
    } catch (err) {
      setErrorLista(mensajeDeError(err))
    }
  }

  async function eliminar() {
    if (!porEliminar) return
    setEliminando(true)
    setErrorEliminar('')
    try {
      await api.delete(`/usuarios/${porEliminar.id}`)
      setPorEliminar(null)
      setExito('Usuario eliminado.')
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
          <h1 className="text-3xl font-extrabold tracking-tight">Usuarios</h1>
          <p className="mt-1 text-pino-suave">Personal administrativo que ingresa al sistema, y sus series de comprobantes.</p>
        </div>
        <Boton onClick={() => abrirFormulario(null)} className="self-start sm:self-auto">
          <Plus size={18} /> Nuevo usuario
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
              aria-label="Buscar usuarios"
              className="w-full rounded-lg border border-borde bg-niebla py-2 pr-3 pl-10 text-[15px] focus:border-verde focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {errorLista && (
          <div className="p-5">
            <Aviso texto={errorLista} />
          </div>
        )}

        {cargando && !resultado ? (
          <div className="grid place-items-center py-16 text-verde">
            <LoaderCircle className="animate-spin" size={28} />
          </div>
        ) : resultado && resultado.datos.length === 0 ? (
          <p className="px-5 py-14 text-center font-bold">Ningún usuario coincide con la búsqueda.</p>
        ) : (
          <ul className={`divide-y divide-borde ${cargando ? 'opacity-60' : ''}`}>
            {resultado?.datos.map((u) => {
              const activo = u.estUse === 'ACTIVO'
              const soyYo = u.id === yo?.id
              return (
                <li key={u.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      <span className="truncate">{u.name}</span>
                      {soyYo && <span className="rounded-full bg-menta px-2 py-0.5 text-xs text-verde-oscuro">Tú</span>}
                      <span className="rounded-full bg-niebla px-2 py-0.5 text-xs text-pino-suave ring-1 ring-borde">
                        {NOMBRE_CARGO[cargoDeUsuario(u.tipUse)]}
                      </span>
                    </p>
                    <p className="truncate text-sm text-pino-suave">
                      Doc. {u.nroDoc}. {u.email}
                    </p>
                    <p className="mt-1 text-sm text-pino-suave">
                      {u.series.length
                        ? `Series: ${u.series.map((s) => s.nombre).join(', ')}`
                        : 'Sin series de comprobantes'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      role="switch"
                      aria-checked={activo}
                      aria-label={`${activo ? 'Desactivar' : 'Activar'} a ${u.name}`}
                      disabled={soyYo}
                      onClick={() => cambiarEstado(u)}
                      title={soyYo ? 'No puedes desactivar tu propia cuenta' : undefined}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold hover:bg-niebla disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className={`relative h-5 w-9 rounded-full transition-colors ${activo ? 'bg-verde' : 'bg-borde'}`}>
                        <span
                          className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${activo ? 'left-4.5' : 'left-0.5'}`}
                        />
                      </span>
                      <span className={activo ? 'text-verde-oscuro' : 'text-pino-suave'}>{activo ? 'Activo' : 'Inactivo'}</span>
                    </button>
                    <button
                      onClick={() => setConSeries(u)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 text-sm font-bold hover:bg-niebla"
                    >
                      <FileStack size={15} /> Series
                    </button>
                    <button
                      onClick={() => setConEnlace(u)}
                      className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                      aria-label={`Enlace de nueva contraseña para ${u.name}`}
                      title="Enlace para nueva contraseña"
                    >
                      <KeyRound size={17} />
                    </button>
                    <button
                      onClick={() => abrirFormulario(u)}
                      className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                      aria-label={`Editar ${u.name}`}
                      title="Editar"
                    >
                      <Pencil size={17} />
                    </button>
                    {!soyYo && (
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(u)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${u.name}`}
                        title="Eliminar"
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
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

      <Modal titulo={editando ? 'Editar usuario' : 'Nuevo usuario'} abierto={formAbierto} onCerrar={cerrarForm} ancho="grande">
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id="nroDoc"
              etiqueta="Número de documento"
              maxLength={15}
              value={form.nroDoc}
              onChange={(e) => setForm({ ...form, nroDoc: e.target.value })}
              autoFocus
              required
            />
            <Campo
              id="name"
              etiqueta="Nombre completo"
              maxLength={191}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <Campo
              id="email"
              etiqueta="Correo"
              type="email"
              maxLength={191}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <Campo
              id="telUse"
              etiqueta="Teléfono (opcional)"
              maxLength={15}
              value={form.telUse}
              onChange={(e) => setForm({ ...form, telUse: e.target.value })}
            />
          </div>
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">Cargo</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {CARGOS.map((c) => (
                <label
                  key={c.valor}
                  className={`cursor-pointer rounded-xl border p-3 ${form.tipUse === c.valor ? 'border-verde bg-menta/50' : 'border-borde hover:bg-niebla'}`}
                >
                  <span className="flex items-center gap-2 font-bold">
                    <input
                      type="radio"
                      name="cargo"
                      value={c.valor}
                      checked={form.tipUse === c.valor}
                      onChange={() => setForm({ ...form, tipUse: c.valor })}
                      className="accent-verde"
                    />
                    {c.texto}
                  </span>
                  <span className="mt-1 block text-xs text-pino-suave">{c.detalle}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="rounded-xl bg-niebla p-4">
            <legend className="sr-only">Contraseña</legend>
            <p className="font-bold">{editando ? 'Cambiar contraseña' : 'Contraseña'}</p>
            <p className="mt-0.5 mb-3 text-sm text-pino-suave">
              {editando ? 'Déjalo vacío para mantener la actual. Si la cambias, al entrar tendrá que crear una propia.' : 'Contraseña provisional (mínimo 4 caracteres). Al entrar por primera vez tendrá que crear una propia.'}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id="password"
                etiqueta={editando ? 'Nueva contraseña' : 'Contraseña'}
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editando}
              />
              <Campo
                id="confirmar"
                etiqueta="Repite la contraseña"
                type="password"
                autoComplete="new-password"
                value={form.confirmar}
                onChange={(e) => setForm({ ...form, confirmar: e.target.value })}
                required={!editando}
              />
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : 'Crear usuario'}
            </Boton>
          </div>
        </form>
      </Modal>

      {conSeries && (
        <SeriesDeUsuario
          usuario={conSeries}
          onCerrar={cerrarSeries}
          onCambio={() => void cargar()}
        />
      )}

      <Modal titulo="Eliminar usuario" abierto={!!porEliminar} onCerrar={cerrarEliminar}>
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
                Se eliminará a <strong className="text-pino">{porEliminar?.name}</strong> junto con sus series. Si ya
                registró matrículas, no se podrá: en ese caso desactívalo.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar usuario
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
      {conEnlace && (
        <EnlaceClave endpoint={`/usuarios/${conEnlace.id}/enlace-clave`} nombre={conEnlace.name} onCerrar={() => setConEnlace(null)} />
      )}
    </div>
  )
}

// Series de comprobantes de un usuario (createserie / deleteserie de Laravel)
function SeriesDeUsuario({ usuario, onCerrar, onCambio }: { usuario: Usuario; onCerrar: () => void; onCambio: () => void }) {
  const [tipo, setTipo] = useState('03')
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function agregar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await api.post(`/usuarios/${usuario.id}/series`, { idTipoDoc: tipo, nombre })
      setNombre('')
      onCambio()
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function quitar(serie: Serie) {
    setError('')
    try {
      await api.delete(`/series/${serie.idSerieDoc}`)
      onCambio()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  return (
    <Modal titulo={`Series de ${usuario.name}`} abierto onCerrar={onCerrar}>
      <div className="space-y-5">
        <p className="text-sm text-pino-suave">
          Con estas series emite boletas, facturas y notas de crédito. El número de cada comprobante sigue solo.
        </p>
        {error && <Aviso texto={error} />}

        {usuario.series.length === 0 ? (
          <p className="rounded-xl border border-dashed border-borde px-4 py-6 text-center text-sm text-pino-suave">
            Aún no tiene series.
          </p>
        ) : (
          <ul className="divide-y divide-borde rounded-xl border border-borde">
            {usuario.series.map((s) => (
              <li key={s.idSerieDoc} className="flex items-center justify-between px-4 py-2.5">
                <span>
                  <strong className="tabular-nums">{s.nombre}</strong>
                  <span className="text-pino-suave">, {nombreTipo(s.idTipoDoc).toLowerCase()}</span>
                </span>
                <button
                  onClick={() => quitar(s)}
                  className="rounded-lg p-1.5 text-pino-suave hover:bg-error/10 hover:text-error"
                  aria-label={`Quitar serie ${s.nombre}`}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={agregar} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <Selector id="tipoSerie" etiqueta="Tipo" opciones={TIPOS_SERIE} value={tipo} onChange={(e) => setTipo(e.target.value)} />
          <Campo
            id="nombreSerie"
            etiqueta="Serie"
            placeholder={EJEMPLO_SERIE[tipo]}
            maxLength={4}
            value={nombre}
            onChange={(e) => setNombre(e.target.value.toUpperCase())}
            required
          />
          <Boton type="submit" cargando={guardando} aria-label="Agregar serie">
            <Plus size={18} />
          </Boton>
        </form>
      </div>
    </Modal>
  )
}

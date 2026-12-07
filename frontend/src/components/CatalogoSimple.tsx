import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from './Modal'
import { Aviso, Boton, Campo } from './ui'

// Página genérica para tablas simples (productos, formas de pago, descuentos…):
// lista con búsqueda y páginas, formulario para crear/editar y eliminar.

type Fila = Record<string, unknown>

export interface ColumnaCatalogo<T extends Fila> {
  titulo: string
  valor: (fila: T) => ReactNode
  alinear?: 'derecha'
}

export interface CampoCatalogo {
  id: string
  etiqueta: string
  tipo?: 'text' | 'number'
  placeholder?: string
  maxLength?: number
  min?: number
  max?: number
  step?: string
  ayuda?: string
}

interface Props<T extends Fila> {
  titulo: string
  descripcion: string
  endpoint: string // ej: "/productos"
  claveId: keyof T & string // ej: "idProducto"
  nombreDe: (fila: T) => string
  singular: string // ej: "producto"
  femenino?: boolean // "Nueva forma de pago" en vez de "Nuevo …"
  columnas: ColumnaCatalogo<T>[]
  campos: CampoCatalogo[]
  buscarPlaceholder: string
}

interface Pagina<T> {
  datos: T[]
  total: number
  pagina: number
  porPagina: number
}

export default function CatalogoSimple<T extends Fila>(props: Props<T>) {
  const { titulo, descripcion, endpoint, claveId, nombreDe, singular, femenino, columnas, campos } = props
  const nuevo = `${femenino ? 'Nueva' : 'Nuevo'} ${singular}`

  const [resultado, setResultado] = useState<Pagina<T> | null>(null)
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [cargando, setCargando] = useState(true)
  const [errorLista, setErrorLista] = useState('')
  const [exito, setExito] = useState('')

  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<T | null>(null)
  const [valores, setValores] = useState<Record<string, string>>({})
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [porEliminar, setPorEliminar] = useState<T | null>(null)
  const [errorEliminar, setErrorEliminar] = useState('')
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setErrorLista('')
    try {
      const { data } = await api.get<Pagina<T>>(endpoint, { params: { buscar, pagina } })
      setResultado(data)
    } catch (err) {
      setErrorLista(mensajeDeError(err))
    } finally {
      setCargando(false)
    }
  }, [endpoint, buscar, pagina])

  useEffect(() => {
    const id = setTimeout(cargar, 300)
    return () => clearTimeout(id)
  }, [cargar])

  useEffect(() => {
    if (!exito) return
    const id = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(id)
  }, [exito])

  function abrirFormulario(fila: T | null) {
    setEditando(fila)
    setValores(Object.fromEntries(campos.map((c) => [c.id, fila ? String(fila[c.id] ?? '') : ''])))
    setErrorForm('')
    setFormAbierto(true)
  }

  const cerrarForm = useCallback(() => setFormAbierto(false), [])
  const cerrarEliminar = useCallback(() => setPorEliminar(null), [])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrorForm('')
    setGuardando(true)
    const datos = Object.fromEntries(
      campos.map((c) => [c.id, c.tipo === 'number' ? Number(valores[c.id]) : valores[c.id]]),
    )
    try {
      if (editando) {
        await api.patch(`${endpoint}/${editando[claveId]}`, datos)
        setExito(`${capitalizar(singular)} ${femenino ? 'actualizada' : 'actualizado'}.`)
      } else {
        await api.post(endpoint, datos)
        setExito(`${capitalizar(singular)} ${femenino ? 'creada' : 'creado'}.`)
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
      await api.delete(`${endpoint}/${porEliminar[claveId]}`)
      setPorEliminar(null)
      setExito(`${capitalizar(singular)} ${femenino ? 'eliminada' : 'eliminado'}.`)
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
          <h1 className="text-3xl font-extrabold tracking-tight">{titulo}</h1>
          <p className="mt-1 text-pino-suave">{descripcion}</p>
        </div>
        <Boton onClick={() => abrirFormulario(null)} className="self-start sm:self-auto">
          <Plus size={18} /> {nuevo}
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
              placeholder={props.buscarPlaceholder}
              aria-label={`Buscar en ${titulo.toLowerCase()}`}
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
            <p className="font-bold">{buscar ? 'Nada coincide con la búsqueda.' : `Todavía no hay registros.`}</p>
            <p className="mt-1 text-pino-suave">
              {buscar ? 'Prueba con otra palabra.' : `Crea el primero con el botón ${nuevo}.`}
            </p>
          </div>
        ) : (
          <table className={`w-full text-left ${cargando ? 'opacity-60' : ''}`}>
            <thead>
              <tr className="text-sm text-pino-suave">
                {columnas.map((c) => (
                  <th key={c.titulo} className={`px-5 py-3 font-semibold ${c.alinear === 'derecha' ? 'text-right' : ''}`}>
                    {c.titulo}
                  </th>
                ))}
                <th className="px-5 py-3">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {resultado?.datos.map((fila) => (
                <tr key={String(fila[claveId])}>
                  {columnas.map((c, i) => (
                    <td
                      key={c.titulo}
                      className={`py-3.5 ${i === 0 ? 'pl-4 font-bold sm:pl-5' : 'px-3 sm:px-5'} ${
                        c.alinear === 'derecha' ? 'text-right tabular-nums' : ''
                      }`}
                    >
                      {c.valor(fila)}
                    </td>
                  ))}
                  <td className="py-3.5 pr-3 sm:pr-5">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => abrirFormulario(fila)}
                        className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Editar ${nombreDe(fila)}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorEliminar('')
                          setPorEliminar(fila)
                        }}
                        className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error"
                        aria-label={`Eliminar ${nombreDe(fila)}`}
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

      <Modal titulo={editando ? `Editar ${singular}` : nuevo} abierto={formAbierto} onCerrar={cerrarForm}>
        <form onSubmit={guardar} className="space-y-5">
          {errorForm && <Aviso texto={errorForm} />}
          {campos.map((c, i) => (
            <div key={c.id}>
              <Campo
                id={c.id}
                etiqueta={c.etiqueta}
                type={c.tipo ?? 'text'}
                placeholder={c.placeholder}
                maxLength={c.maxLength}
                min={c.min}
                max={c.max}
                step={c.step}
                value={valores[c.id] ?? ''}
                onChange={(e) => setValores({ ...valores, [c.id]: e.target.value })}
                autoFocus={i === 0}
                required
              />
              {c.ayuda && <p className="mt-1.5 text-sm text-pino-suave">{c.ayuda}</p>}
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <Boton type="button" variante="secundario" onClick={cerrarForm}>
              Cancelar
            </Boton>
            <Boton type="submit" cargando={guardando}>
              {editando ? 'Guardar cambios' : `Crear ${singular}`}
            </Boton>
          </div>
        </form>
      </Modal>

      <Modal titulo={`Eliminar ${singular}`} abierto={!!porEliminar} onCerrar={cerrarEliminar}>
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
                Se eliminará <strong className="text-pino">{porEliminar ? nombreDe(porEliminar) : ''}</strong>. Esta
                acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={cerrarEliminar}>
                  Cancelar
                </Boton>
                <Boton variante="peligro" cargando={eliminando} onClick={eliminar}>
                  Eliminar
                </Boton>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  )
}

const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

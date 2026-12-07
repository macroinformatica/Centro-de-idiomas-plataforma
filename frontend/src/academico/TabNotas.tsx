import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import { Aviso, Boton } from '../components/ui'
import { claseNota, finales, formatoNota, promedio } from './notas'
import type { Subnotas } from './notas'

interface FilaNotas {
  idModulo: number
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string; fotoEst: string | null }
  nota1: Subnotas | null
  nota2: Subnotas | null
  nota3: Subnotas | null
  examen: number | null
  recuperacion: number | null
}

type CampoNota = 'nota1' | 'nota2' | 'nota3'
const ETIQUETA: Record<CampoNota, string> = { nota1: 'Nota 1', nota2: 'Nota 2', nota3: 'Nota 3' }

// Registro de notas de un módulo (detalle_modulo_docente de Laravel).
// Cada nota tiene 3 subnotas; el examen y la recuperación se escriben directo.
export default function TabNotas({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const url = `/docente/grupos/${idGrupo}/modulos/${nroModulo}/notas`
  const [filas, setFilas] = useState<FilaNotas[] | null>(null)
  const [cambiados, setCambiados] = useState<Set<number>>(new Set())
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [editando, setEditando] = useState<{ idModulo: number; campo: CampoNota } | null>(null)

  useEffect(() => {
    let activo = true
    api
      .get<FilaNotas[]>(url)
      .then(({ data }) => activo && setFilas(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [url])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(t)
  }, [exito])

  function cambiar(idModulo: number, cambio: Partial<FilaNotas>) {
    setFilas((f) => f?.map((x) => (x.idModulo === idModulo ? { ...x, ...cambio } : x)) ?? null)
    setCambiados((c) => new Set(c).add(idModulo))
  }

  async function guardar() {
    if (!filas) return
    setError('')
    setGuardando(true)
    try {
      const notas = filas
        .filter((f) => cambiados.has(f.idModulo))
        .map((f) => ({
          idModulo: f.idModulo,
          nota1: f.nota1,
          nota2: f.nota2,
          nota3: f.nota3,
          notaExamen: f.examen,
          notaRecuperacion: f.recuperacion,
        }))
      const { data } = await api.put<FilaNotas[]>(url, { notas })
      setFilas(data)
      setCambiados(new Set())
      setExito('Notas guardadas.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  const cerrar = useCallback(() => setEditando(null), [])

  if (!filas) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-20 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const filaEditando = editando ? filas.find((f) => f.idModulo === editando.idModulo) : null

  return (
    <div>
      <p className="text-sm text-pino-suave">
        Nota final = Nota 1, 2 y 3 (22 % cada una) + Examen (34 %). Si hay recuperación, la Final 2 la usa en lugar del examen. Toca
        una nota para escribir sus 3 subnotas.
      </p>

      {error && (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      )}
      {exito && (
        <div className="mt-4">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}

      {filas.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          Este módulo no tiene alumnos.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-borde bg-white">
          <table className="w-full text-left">
            <thead>
              <tr className="text-sm text-pino-suave">
                <th className="sticky left-0 z-10 bg-white px-4 py-3 font-semibold">Alumno</th>
                {(['nota1', 'nota2', 'nota3'] as CampoNota[]).map((c) => (
                  <th key={c} className="px-2 py-3 text-center font-semibold whitespace-nowrap">
                    {ETIQUETA[c]}
                  </th>
                ))}
                <th className="px-2 py-3 text-center font-semibold">Examen</th>
                <th className="px-2 py-3 text-center font-semibold">Final</th>
                <th className="px-2 py-3 text-center font-semibold whitespace-nowrap">Recuperación</th>
                <th className="px-2 py-3 text-center font-semibold whitespace-nowrap">Final 2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borde border-t border-borde">
              {filas.map((f) => {
                const { final, final2 } = finales(f.nota1, f.nota2, f.nota3, f.examen, f.recuperacion)
                return (
                  <tr key={f.idModulo} className={cambiados.has(f.idModulo) ? 'bg-amber-50' : ''}>
                    <td className={`sticky left-0 z-10 px-3 py-3 sm:px-4 ${cambiados.has(f.idModulo) ? 'bg-amber-50' : 'bg-white'}`}>
                      <div className="flex items-center gap-3">
                        <span className="hidden sm:block">
                          <Avatar nombre={f.estudiante.nomEst} foto={f.estudiante.fotoEst} />
                        </span>
                        <p className="max-w-[8.5rem] leading-tight font-bold sm:max-w-none sm:whitespace-nowrap">{f.estudiante.nomEst}</p>
                      </div>
                    </td>
                    {(['nota1', 'nota2', 'nota3'] as CampoNota[]).map((c) => (
                      <td key={c} className="px-2 py-3 text-center">
                        <button
                          onClick={() => setEditando({ idModulo: f.idModulo, campo: c })}
                          className={`min-w-14 rounded-lg border border-borde px-2 py-1.5 font-bold tabular-nums hover:border-verde hover:bg-menta/50 ${claseNota(f[c] ? promedio(f[c]) : null)}`}
                          aria-label={`${ETIQUETA[c]} de ${f.estudiante.nomEst}`}
                        >
                          {f[c] ? formatoNota(promedio(f[c])) : '—'}
                        </button>
                      </td>
                    ))}
                    <td className="px-2 py-3 text-center">
                      <NotaDirecta
                        valor={f.examen}
                        etiqueta={`Examen de ${f.estudiante.nomEst}`}
                        onCambiar={(v) => cambiar(f.idModulo, { examen: v })}
                      />
                    </td>
                    <td className="px-2 py-3 text-center text-lg font-extrabold tabular-nums">{final}</td>
                    <td className="px-2 py-3 text-center">
                      <NotaDirecta
                        valor={f.recuperacion}
                        etiqueta={`Recuperación de ${f.estudiante.nomEst}`}
                        onCambiar={(v) => cambiar(f.idModulo, { recuperacion: v })}
                      />
                    </td>
                    <td className={`px-2 py-3 text-center text-lg font-extrabold tabular-nums ${claseNota(final2)}`}>
                      {final2 ?? '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {cambiados.size > 0 && (
        <div className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borde bg-white p-3 shadow-[0_10px_30px_-12px_rgba(23,66,58,0.35)]">
          <span className="px-2 text-sm font-semibold">
            {cambiados.size} {cambiados.size === 1 ? 'alumno con cambios' : 'alumnos con cambios'} sin guardar
          </span>
          <Boton onClick={guardar} cargando={guardando}>
            Guardar notas
          </Boton>
        </div>
      )}

      {editando && filaEditando && (
        <EditarSubnotas
          titulo={`${ETIQUETA[editando.campo]} de ${filaEditando.estudiante.nomEst}`}
          valor={filaEditando[editando.campo]}
          onCerrar={cerrar}
          onAceptar={(s) => {
            cambiar(editando.idModulo, { [editando.campo]: s })
            setEditando(null)
          }}
        />
      )}
    </div>
  )
}

// Campo de nota de 0 a 20 que se puede dejar vacío
function NotaDirecta({ valor, etiqueta, onCambiar }: { valor: number | null; etiqueta: string; onCambiar: (v: number | null) => void }) {
  const [texto, setTexto] = useState(valor === null ? '' : String(valor))
  const invalido = texto !== '' && (Number.isNaN(Number(texto)) || Number(texto) < 0 || Number(texto) > 20)

  return (
    <input
      type="number"
      min={0}
      max={20}
      step="0.5"
      inputMode="decimal"
      aria-label={etiqueta}
      aria-invalid={invalido}
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value)
        const n = e.target.value === '' ? null : Number(e.target.value)
        if (n === null || (!Number.isNaN(n) && n >= 0 && n <= 20)) onCambiar(n)
      }}
      className={`w-16 rounded-lg border px-2 py-1.5 text-center font-bold tabular-nums focus:outline-none ${
        invalido ? 'border-error text-error' : 'border-borde focus:border-verde'
      }`}
    />
  )
}

// Ventana para escribir las 3 subnotas (desglose_nota de Laravel)
function EditarSubnotas({
  titulo,
  valor,
  onCerrar,
  onAceptar,
}: {
  titulo: string
  valor: Subnotas | null
  onCerrar: () => void
  onAceptar: (s: Subnotas | null) => void
}) {
  const [s, setS] = useState<string[]>(valor ? valor.map(String) : ['', '', ''])
  const [error, setError] = useState('')
  const numeros = s.map(Number)
  const completas = s.every((x) => x !== '')
  const vista = completas ? promedio(numeros as Subnotas) : null

  function aceptar(e: FormEvent) {
    e.preventDefault()
    if (s.every((x) => x === '')) return onAceptar(null)
    if (!completas) return setError('Completa las 3 subnotas o deja las 3 vacías para borrar la nota.')
    if (numeros.some((n) => Number.isNaN(n) || n < 0 || n > 20)) return setError('Cada subnota va de 0 a 20.')
    onAceptar(numeros as Subnotas)
  }

  return (
    <Modal titulo={titulo} abierto onCerrar={onCerrar}>
      <form onSubmit={aceptar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <label key={i} className="block">
              <span className="mb-1.5 block text-sm font-bold">Subnota {i + 1}</span>
              <input
                type="number"
                min={0}
                max={20}
                step="0.5"
                inputMode="decimal"
                autoFocus={i === 0}
                value={s[i]}
                onChange={(e) => setS(s.map((x, j) => (j === i ? e.target.value : x)))}
                className="w-full rounded-lg border border-borde px-3 py-2.5 text-center text-lg font-bold tabular-nums focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
              />
            </label>
          ))}
        </div>
        <p className="rounded-xl bg-niebla px-4 py-3 text-sm text-pino-suave">
          Promedio: <strong className="text-lg text-pino tabular-nums">{vista === null ? '—' : formatoNota(vista)}</strong>
        </p>
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit">Aceptar</Boton>
        </div>
      </form>
    </Modal>
  )
}

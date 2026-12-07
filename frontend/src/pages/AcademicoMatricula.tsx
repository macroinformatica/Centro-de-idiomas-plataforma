import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeftRight, ChevronLeft, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo, Selector } from '../components/ui'
import { claseNota, formatoNota } from '../academico/notas'

interface Modulo {
  idModulo: number
  nroModulo: number
  grupo: { idGrupo: number; nombreGrupo: string; docente: string | null } | null
  promedio1: number
  promedio2: number
  promedio3: number
  nota1: unknown
  nota2: unknown
  nota3: unknown
  examen: number | null
  recuperacion: number | null
  final: number
  final2: number | null
  tieneNotas: boolean
}

interface Datos {
  idMatricula: number
  estudiante: { idEstudiante: number; nomEst: string }
  curso: { nomCur: string }
  grupos: { idGrupo: number; nombreGrupo: string; docente: string | null }[]
  modulos: Modulo[]
}

// Administrador → Notas y módulos de una matrícula (index_modulo de Laravel)
export default function AcademicoMatricula() {
  const { id, idMatricula } = useParams()
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [form, setForm] = useState<Modulo | 'nuevo' | null>(null)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Datos>(`/matriculas/${idMatricula}/academico`)
      setDatos(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [idMatricula])

  useEffect(() => {
    let activo = true
    api
      .get<Datos>(`/matriculas/${idMatricula}/academico`)
      .then(({ data }) => activo && setDatos(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idMatricula])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(t)
  }, [exito])

  async function eliminar(m: Modulo) {
    setError('')
    try {
      const { data } = await api.delete<{ mensaje: string }>(`/modulos/${m.idModulo}`)
      setExito(data.mensaje)
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  const nota = (n: unknown, p: number) => (n ? formatoNota(p) : '—')

  return (
    <div>
      <Link to={`/estudiantes/${id}`} className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro">
        <ChevronLeft size={18} /> {datos?.estudiante.nomEst ?? 'Ficha del estudiante'}
      </Link>

      {!datos ? (
        error ? (
          <div className="mt-4">
            <Aviso texto={error} />
          </div>
        ) : (
          <div className="grid place-items-center py-24 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight">Notas y módulos</h1>
              <p className="mt-1 text-pino-suave">
                {datos.curso.nomCur}. Las notas las registra el docente de cada grupo.
              </p>
            </div>
            <Boton variante="secundario" onClick={() => setForm('nuevo')} className="self-start sm:self-auto">
              <Plus size={18} /> Agregar módulo
            </Boton>
          </div>

          {(error || exito) && (
            <div className="mt-5">
              <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
            </div>
          )}

          <div className="mt-6 overflow-x-auto rounded-xl border border-borde bg-white">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-pino-suave">
                  <th className="px-4 py-3 font-semibold">Módulo</th>
                  <th className="px-3 py-3 font-semibold">Grupo</th>
                  <th className="px-2 py-3 text-center font-semibold">N1</th>
                  <th className="px-2 py-3 text-center font-semibold">N2</th>
                  <th className="px-2 py-3 text-center font-semibold">N3</th>
                  <th className="px-2 py-3 text-center font-semibold">Examen</th>
                  <th className="px-2 py-3 text-center font-semibold">Final</th>
                  <th className="px-2 py-3 text-center font-semibold">Recup.</th>
                  <th className="px-2 py-3 text-center font-semibold">Final 2</th>
                  <th className="px-3 py-3">
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde border-t border-borde">
                {datos.modulos.map((m) => (
                  <tr key={m.idModulo}>
                    <td className="px-4 py-3 text-lg font-extrabold tabular-nums">{m.nroModulo}</td>
                    <td className="px-3 py-3">
                      <p className="font-semibold whitespace-nowrap">{m.grupo?.nombreGrupo ?? '—'}</p>
                      <p className="text-sm whitespace-nowrap text-pino-suave">{m.grupo?.docente}</p>
                    </td>
                    <td className={`px-2 py-3 text-center tabular-nums ${claseNota(m.nota1 ? 1 : null)}`}>{nota(m.nota1, m.promedio1)}</td>
                    <td className={`px-2 py-3 text-center tabular-nums ${claseNota(m.nota2 ? 1 : null)}`}>{nota(m.nota2, m.promedio2)}</td>
                    <td className={`px-2 py-3 text-center tabular-nums ${claseNota(m.nota3 ? 1 : null)}`}>{nota(m.nota3, m.promedio3)}</td>
                    <td className={`px-2 py-3 text-center tabular-nums ${claseNota(m.examen)}`}>{m.examen ?? '—'}</td>
                    <td className={`px-2 py-3 text-center text-lg font-extrabold tabular-nums ${m.tieneNotas ? '' : 'text-pino-suave/50'}`}>
                      {m.tieneNotas ? m.final : '—'}
                    </td>
                    <td className={`px-2 py-3 text-center tabular-nums ${claseNota(m.recuperacion)}`}>{m.recuperacion ?? '—'}</td>
                    <td className={`px-2 py-3 text-center font-extrabold tabular-nums ${claseNota(m.final2)}`}>{m.final2 ?? '—'}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setForm(m)} className="rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro" aria-label={`Cambiar grupo del módulo ${m.nroModulo}`} title="Cambiar grupo">
                          <ArrowLeftRight size={17} />
                        </button>
                        <button
                          onClick={() => eliminar(m)}
                          disabled={m.tieneNotas}
                          className="rounded-lg p-2 text-pino-suave hover:bg-error/10 hover:text-error disabled:cursor-not-allowed disabled:opacity-30"
                          aria-label={`Eliminar módulo ${m.nroModulo}`}
                          title={m.tieneNotas ? 'Tiene notas: no se puede eliminar' : 'Eliminar'}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {form && (
            <FormModulo
              idMatricula={datos.idMatricula}
              modulo={form === 'nuevo' ? null : form}
              grupos={datos.grupos}
              siguiente={Math.max(0, ...datos.modulos.map((m) => m.nroModulo)) + 1}
              onCerrar={() => setForm(null)}
              onGuardado={(m) => {
                setForm(null)
                setExito(m)
                void cargar()
              }}
            />
          )}
        </>
      )}
    </div>
  )
}

function FormModulo({
  idMatricula,
  modulo,
  grupos,
  siguiente,
  onCerrar,
  onGuardado,
}: {
  idMatricula: number
  modulo: Modulo | null
  grupos: Datos['grupos']
  siguiente: number
  onCerrar: () => void
  onGuardado: (m: string) => void
}) {
  const [nro, setNro] = useState(String(modulo?.nroModulo ?? siguiente))
  const [idGrupo, setIdGrupo] = useState(String(modulo?.grupo?.idGrupo ?? ''))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    const datos = { nroModulo: Number(nro), idGrupo: Number(idGrupo) }
    try {
      if (modulo) await api.patch(`/modulos/${modulo.idModulo}`, datos)
      else await api.post(`/matriculas/${idMatricula}/modulos`, datos)
      onGuardado(modulo ? `Módulo ${nro} actualizado.` : `Módulo ${nro} agregado.`)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={modulo ? `Módulo ${modulo.nroModulo}` : 'Agregar módulo'} abierto onCerrar={onCerrar}>
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}
        <Campo id="nroModulo" etiqueta="Número de módulo" type="number" min={1} max={24} value={nro} onChange={(e) => setNro(e.target.value)} required />
        <Selector
          id="grupoModulo"
          etiqueta="Grupo"
          opciones={grupos.map((g) => ({ valor: String(g.idGrupo), texto: g.docente ? `${g.nombreGrupo} (${g.docente})` : g.nombreGrupo }))}
          value={idGrupo}
          onChange={(e) => setIdGrupo(e.target.value)}
          required
        />
        <p className="text-sm text-pino-suave">Cambiar de grupo sirve, por ejemplo, cuando el alumno pasa a otro horario. Sus notas se conservan.</p>
        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardando}>
            Guardar
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ClipboardCheck, LoaderCircle, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { hoyEnLima } from '../lib/dinero'
import Avatar from '../components/Avatar'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import VistaAsistencia from './VistaAsistencia'
import { ESTADOS_ASISTENCIA, ESTILO_ESTADO, fechaCompleta } from './asistencia'
import type { DatosAsistencia, EstadoAsistencia } from './asistencia'

interface Marca {
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string; fotoEst: string | null }
  estado: EstadoAsistencia
  observacion: string
}

// Asistencia del módulo: ver, tomar, editar y eliminar (asistencia_* de GrupoDocenteController)
export default function TabAsistencia({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const base = `/docente/grupos/${idGrupo}/modulos/${nroModulo}/asistencia`
  const [version, setVersion] = useState(0)
  const [alumnos, setAlumnos] = useState<DatosAsistencia['estudiantes']>([])
  const [abierto, setAbierto] = useState<'nueva' | number | null>(null)
  const [exito, setExito] = useState('')

  const alCargar = useCallback((d: DatosAsistencia) => setAlumnos(d.estudiantes), [])
  const cerrar = useCallback(() => setAbierto(null), [])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3000)
    return () => clearTimeout(t)
  }, [exito])

  return (
    <div>
      {exito && (
        <div className="mb-4">
          <Aviso texto={exito} tipo="exito" />
        </div>
      )}
      <VistaAsistencia
        endpoint={base}
        endpointExcel={`${base}/excel`}
        version={version}
        onCargado={alCargar}
        onElegirFecha={(idAsistencia) => setAbierto(idAsistencia)}
        acciones={
          <Boton onClick={() => setAbierto('nueva')} disabled={alumnos.length === 0}>
            <ClipboardCheck size={18} /> Tomar asistencia
          </Boton>
        }
      />
      {abierto !== null && (
        <FormAsistencia
          key={String(abierto)}
          base={base}
          idAsistencia={abierto === 'nueva' ? null : abierto}
          alumnos={alumnos}
          onCerrar={cerrar}
          onGuardado={(mensaje) => {
            setAbierto(null)
            setExito(mensaje)
            setVersion((v) => v + 1)
          }}
        />
      )}
    </div>
  )
}

// Ventana para tomar o editar la asistencia de una fecha
function FormAsistencia({
  base,
  idAsistencia,
  alumnos,
  onCerrar,
  onGuardado,
}: {
  base: string
  idAsistencia: number | null
  alumnos: DatosAsistencia['estudiantes']
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}) {
  const nueva = idAsistencia === null
  const [fecha, setFecha] = useState(hoyEnLima())
  const [observacion, setObservacion] = useState('')
  const [marcas, setMarcas] = useState<Marca[] | null>(
    nueva
      ? alumnos.map((a) => ({
          estudiante: { idEstudiante: a.idEstudiante, nomEst: a.nomEst, nroDoc: a.nroDoc, fotoEst: a.fotoEst },
          estado: 'ASISTENCIA',
          observacion: '',
        }))
      : null,
  )
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)

  // Al editar, trae lo que se marcó ese día
  useEffect(() => {
    if (nueva) return
    let activo = true
    api
      .get<{ fecha: string; observacion: string | null; detalles: { estudiante: Marca['estudiante']; estado: string | null; observacion: string | null }[] }>(
        `/docente/asistencias/${idAsistencia}`,
      )
      .then(({ data }) => {
        if (!activo) return
        setFecha(data.fecha)
        setObservacion(data.observacion ?? '')
        setMarcas(
          data.detalles.map((d) => ({
            estudiante: d.estudiante,
            estado: (d.estado as EstadoAsistencia) ?? 'ASISTENCIA',
            observacion: d.observacion ?? '',
          })),
        )
      })
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [nueva, idAsistencia])

  function marcar(i: number, cambio: Partial<Marca>) {
    setMarcas((m) => m?.map((x, j) => (j === i ? { ...x, ...cambio } : x)) ?? null)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!marcas) return
    setError('')
    setGuardando(true)
    const datos = {
      fecha,
      observacion,
      detalles: marcas.map((m) => ({ idEstudiante: m.estudiante.idEstudiante, estado: m.estado, observacion: m.observacion })),
    }
    try {
      if (nueva) await api.post(base, datos)
      else await api.put(`/docente/asistencias/${idAsistencia}`, datos)
      onGuardado(nueva ? `Asistencia del ${fechaCompleta(fecha)} registrada.` : 'Asistencia actualizada.')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar() {
    setGuardando(true)
    try {
      const { data } = await api.delete<{ mensaje: string }>(`/docente/asistencias/${idAsistencia}`)
      onGuardado(data.mensaje)
    } catch (err) {
      setError(mensajeDeError(err))
      setGuardando(false)
    }
  }

  const resumen = marcas
    ? ESTADOS_ASISTENCIA.map((e) => ({ e, n: marcas.filter((m) => m.estado === e).length })).filter((x) => x.n > 0)
    : []

  return (
    <Modal titulo={nueva ? 'Tomar asistencia' : 'Editar asistencia'} abierto onCerrar={onCerrar} ancho="grande">
      {!marcas ? (
        error ? (
          <Aviso texto={error} />
        ) : (
          <div className="grid place-items-center py-10 text-verde">
            <LoaderCircle className="animate-spin" size={26} />
          </div>
        )
      ) : (
        <form onSubmit={guardar} className="space-y-5">
          {error && <Aviso texto={error} />}
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <Campo id="fecha" etiqueta="Fecha de la clase" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
            <Campo
              id="obsClase"
              etiqueta="Tema u observación (opcional)"
              maxLength={250}
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-pino-suave">Todos empiezan como "Asistió". Cambia solo a quien llegó tarde o faltó.</p>
            <p className="text-sm font-semibold">{resumen.map((r) => `${r.n} ${ESTILO_ESTADO[r.e].texto.toLowerCase()}`).join(', ')}</p>
          </div>

          <ul className="max-h-[50vh] divide-y divide-borde overflow-y-auto rounded-xl border border-borde">
            {marcas.map((m, i) => (
              <li key={m.estudiante.idEstudiante} className="space-y-2 p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar nombre={m.estudiante.nomEst} foto={m.estudiante.fotoEst} />
                  <p className="min-w-0 flex-1 truncate font-bold">{m.estudiante.nomEst}</p>
                  <div role="radiogroup" aria-label={`Asistencia de ${m.estudiante.nomEst}`} className="flex gap-1">
                    {ESTADOS_ASISTENCIA.map((estado) => {
                      const estilo = ESTILO_ESTADO[estado]
                      const activo = m.estado === estado
                      return (
                        <button
                          key={estado}
                          type="button"
                          role="radio"
                          aria-checked={activo}
                          title={estilo.texto}
                          onClick={() => marcar(i, { estado })}
                          className={`size-9 rounded-lg text-sm font-extrabold transition-colors ${
                            activo ? `${estilo.clase} ring-2 ring-current` : 'bg-niebla text-pino-suave hover:bg-borde'
                          }`}
                        >
                          {estilo.letra}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {m.estado !== 'ASISTENCIA' && (
                  <input
                    aria-label={`Observación de ${m.estudiante.nomEst}`}
                    placeholder="Observación (opcional), ej. cita médica"
                    maxLength={250}
                    value={m.observacion}
                    onChange={(e) => marcar(i, { observacion: e.target.value })}
                    className="w-full rounded-lg border border-borde px-3 py-1.5 text-sm focus:border-verde focus:outline-none"
                  />
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {!nueva &&
              (confirmarBorrar ? (
                <span className="flex items-center gap-2 text-sm">
                  ¿Eliminar esta asistencia?
                  <Boton type="button" variante="peligro" onClick={eliminar} cargando={guardando}>
                    Sí, eliminar
                  </Boton>
                  <Boton type="button" variante="secundario" onClick={() => setConfirmarBorrar(false)}>
                    No
                  </Boton>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmarBorrar(true)}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-2 text-sm font-bold text-pino-suave hover:text-error"
                >
                  <Trash2 size={16} /> Eliminar asistencia
                </button>
              ))}
            <div className="flex justify-end gap-2 sm:ml-auto">
              <Boton type="button" variante="secundario" onClick={onCerrar}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardando}>
                {nueva ? 'Registrar asistencia' : 'Guardar cambios'}
              </Boton>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}

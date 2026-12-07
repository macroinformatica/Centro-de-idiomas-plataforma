import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft, Download, FileArchive, ListChecks, LoaderCircle, Mic, Pencil, TimerOff, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import { descargarArchivo, urlArchivo } from '../../lib/descargar'
import Avatar from '../../components/Avatar'
import { Aviso, Boton } from '../../components/ui'
import FormTarea from '../../academico/FormTarea'
import CalificarEntrega from '../../academico/CalificarEntrega'
import type { EntregaDocente } from '../../academico/CalificarEntrega'
import { esAudio, fechaHora, nombreVisible, textoTardia } from '../../academico/tareas'
import type { Tarea } from '../../academico/tareas'

interface Detalle {
  tarea: Tarea
  leccion: { idLeccion: number; nombreLeccion: string; nroModulo: number }
  grupo: { idGrupo: number; nombreGrupo: string; curso: { nomCur: string } | null }
  alumnos: { estudiante: { idEstudiante: number; nomEst: string; fotoEst: string | null }; entrega: EntregaDocente | null }[]
}

// "2026-10-21T15:30:00.000Z" (hora de Lima guardada tal cual) → "21/10/2026, 15:30"
const momento = (iso: string) => `${iso.slice(0, 10).split('-').reverse().join('/')}, ${iso.slice(11, 16)}`

const etiqueta = 'rounded-full px-2 py-0.5 text-xs font-bold'

// Una tarea con las entregas de los alumnos (tarea_show de Laravel)
export default function TareaDocente() {
  const { id, idTarea } = useParams()
  const navegar = useNavigate()
  const [d, setD] = useState<Detalle | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [editando, setEditando] = useState(false)
  const [calificando, setCalificando] = useState<Detalle['alumnos'][number] | null>(null)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [bajando, setBajando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Detalle>(`/docente/tareas/${idTarea}`)
      setD(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [idTarea])

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/docente/tareas/${idTarea}`)
      .then(({ data }) => activo && setD(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idTarea])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 4000)
    return () => clearTimeout(t)
  }, [exito])

  async function eliminarTarea() {
    try {
      await api.delete(`/docente/tareas/${idTarea}`)
      navegar(`/mis-grupos/${id}/modulos/${d?.leccion.nroModulo}?ver=tareas`, { replace: true })
    } catch (err) {
      setError(mensajeDeError(err))
      setConfirmarBorrar(false)
    }
  }

  async function quitarNota(entrega: EntregaDocente) {
    try {
      await api.delete(`/docente/entregas/${entrega.idEntregaTarea}/revision`)
      setExito('Calificación quitada.')
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  async function bajarZip() {
    setError('')
    setBajando(true)
    try {
      await descargarArchivo(`/docente/tareas/${idTarea}/entregas.zip`, undefined, 'entregas.zip')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setBajando(false)
    }
  }

  if (!d) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-24 text-verde">
        <LoaderCircle className="animate-spin" size={30} />
      </div>
    )
  }

  const { tarea } = d
  const entregadas = d.alumnos.filter((a) => a.entrega).length
  const porCalificar = d.alumnos.filter((a) => a.entrega && !a.entrega.fechaRevision && !a.entrega.devuelta).length
  const devueltas = d.alumnos.filter((a) => a.entrega?.devuelta).length
  const tardia = textoTardia(tarea)

  return (
    <div>
      <Link
        to={`/mis-grupos/${id}/modulos/${d.leccion.nroModulo}?ver=tareas`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Módulo {d.leccion.nroModulo}, {d.leccion.nombreLeccion}
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight">{tarea.titulo}</h1>
          <p className="mt-1 text-pino-suave">
            {d.grupo.curso?.nomCur}, grupo {d.grupo.nombreGrupo}.{' '}
            {tarea.fechaFin ? `Entrega hasta el ${fechaHora(tarea.fechaFin, tarea.horaFin)}.` : 'Sin fecha límite.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {tarea.respuesta === 'AUDIO' && (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-sky-100 px-3 py-1.5 text-sm font-bold text-sky-800">
                <Mic size={15} /> Tarea oral
              </p>
            )}
            {tardia && (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-1.5 text-sm font-bold text-orange-800">
                <TimerOff size={15} /> {tardia}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Boton variante="secundario" onClick={bajarZip} cargando={bajando} disabled={!entregadas} title="Todas las entregas y un resumen en Excel">
            <FileArchive size={16} /> Descargar entregas
          </Boton>
          <Boton variante="secundario" onClick={() => setEditando(true)}>
            <Pencil size={16} /> Editar
          </Boton>
          {confirmarBorrar ? (
            <Boton variante="peligro" onClick={eliminarTarea}>
              Confirmar
            </Boton>
          ) : (
            <Boton variante="secundario" onClick={() => setConfirmarBorrar(true)} aria-label="Eliminar tarea">
              <Trash2 size={16} />
            </Boton>
          )}
        </div>
      </div>

      {(exito || error) && (
        <div className="mt-5">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      {(tarea.descripcion || tarea.archivo || tarea.rubrica?.length) && (
        <div className="mt-5 rounded-xl border border-borde bg-white p-5">
          {tarea.descripcion && <p className="break-words whitespace-pre-line">{tarea.descripcion}</p>}
          {tarea.archivo && esAudio(tarea.archivo) && (
            <audio controls preload="metadata" src={urlArchivo('tareas', tarea.archivo)} className="mt-3 w-full max-w-lg" aria-label="Audio de la tarea" />
          )}
          {tarea.archivo && (
            <a
              href={urlArchivo('tareas', tarea.archivo)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm font-bold hover:bg-niebla"
            >
              <Download size={16} /> {nombreVisible(tarea.archivo)}
            </a>
          )}
          {Boolean(tarea.rubrica?.length) && (
            <div className={tarea.descripcion || tarea.archivo ? 'mt-4 border-t border-borde pt-4' : ''}>
              <p className="flex items-center gap-1.5 text-sm font-bold text-pino-suave">
                <ListChecks size={16} /> Rúbrica
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {tarea.rubrica!.map((c) => (
                  <li key={c.idCriterio} className="rounded-lg bg-niebla px-3 py-1.5 text-sm">
                    <span className="font-bold">{c.nombre}</span> <span className="text-pino-suave tabular-nums">{c.puntaje} pts</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <h2 className="mt-8 text-xl font-extrabold tracking-tight">Entregas</h2>
      <p className="mt-0.5 text-pino-suave">
        {entregadas} de {d.alumnos.length} entregadas
        {porCalificar ? `, ${porCalificar} por calificar` : ''}
        {devueltas ? `, ${devueltas} ${devueltas === 1 ? 'devuelta' : 'devueltas'} para corregir` : ''}.
      </p>

      <ul className="mt-4 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
        {d.alumnos.map((a) => {
          const e = a.entrega
          const corregida = e && e.fechaDevolucion && !e.devuelta && !e.fechaRevision
          return (
            <li key={a.estudiante.idEstudiante} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar nombre={a.estudiante.nomEst} foto={a.estudiante.fotoEst} />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{a.estudiante.nomEst}</p>
                    {e ? (
                      <>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-pino-suave">
                          {corregida ? 'Corrigió el' : 'Entregó el'} {momento(e.fechaEntrega)}
                          {e.tarde && <span className={`${etiqueta} bg-orange-100 text-orange-800`}>Tarde</span>}
                          {e.devuelta && <span className={`${etiqueta} bg-sky-100 text-sky-800`}>Devuelta: esperando corrección</span>}
                          {corregida && <span className={`${etiqueta} bg-violet-100 text-violet-800`}>Corregida</span>}
                        </p>
                        {e.comentarioEstudiante && <p className="text-sm break-words text-pino-suave/90">"{e.comentarioEstudiante}"</p>}
                      </>
                    ) : (
                      <p className="text-sm text-pino-suave/70">Aún no entrega</p>
                    )}
                  </div>
                </div>
                {e && (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={urlArchivo('entrega_tareas', e.archivo)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-3 py-1.5 text-sm font-bold hover:bg-niebla"
                    >
                      <Download size={15} /> {esAudio(e.archivo) ? 'Descargar' : 'Archivo'}
                    </a>
                    {e.fechaRevision ? (
                      <>
                        <button
                          onClick={() => setCalificando(a)}
                          className="inline-flex items-center gap-1 rounded-lg bg-menta px-3 py-1.5 text-sm font-extrabold text-verde-oscuro tabular-nums"
                          title={e.comentarioDocente ?? 'Cambiar nota'}
                        >
                          Nota {e.nota}
                          {e.audioDocente && <Mic size={13} aria-label="Con comentario de voz" />}
                        </button>
                        <button onClick={() => quitarNota(e)} className="px-1.5 text-sm font-bold text-pino-suave hover:text-error">
                          Quitar
                        </button>
                      </>
                    ) : (
                      <Boton variante={e.devuelta ? 'secundario' : 'principal'} onClick={() => setCalificando(a)}>
                        Calificar
                      </Boton>
                    )}
                  </div>
                )}
              </div>
              {e && esAudio(e.archivo) && (
                <div className="mt-3 sm:pl-[52px]">
                  <audio controls preload="none" src={urlArchivo('entrega_tareas', e.archivo)} className="w-full" aria-label={`Audio de ${a.estudiante.nomEst}`} />
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {editando && (
        <FormTarea
          idLeccion={d.leccion.idLeccion}
          tarea={tarea}
          onCerrar={() => setEditando(false)}
          onGuardado={(m) => {
            setEditando(false)
            setExito(m)
            void cargar()
          }}
        />
      )}
      {calificando?.entrega && (
        <CalificarEntrega
          alumno={calificando.estudiante.nomEst}
          tarea={tarea}
          entrega={calificando.entrega}
          onCerrar={() => setCalificando(null)}
          onListo={(m) => {
            setCalificando(null)
            setExito(m)
            void cargar()
          }}
        />
      )}
    </div>
  )
}

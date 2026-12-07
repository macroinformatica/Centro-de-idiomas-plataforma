import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft, ChevronRight, Clock, LoaderCircle, Lock, Play } from 'lucide-react'
import { api, mensajeDeError } from '../../lib/api'
import Modal from '../../components/Modal'
import { Aviso, Boton } from '../../components/ui'
import { momento } from '../../estudiante/tipos'
import type { GrupoResumen } from '../../estudiante/tipos'
import { estadoExamen } from '../../examenes/estadoAlumno'
import type { ExamenAlumno } from '../../examenes/estadoAlumno'
import { NOMBRE_TIPO, disponibilidad, puntos } from '../../examenes/tipos'

interface Detalle extends ExamenAlumno {
  grupo: GrupoResumen
  leccion: { idLeccion: number; nombreLeccion: string; nroModulo: number }
}

// Estudiante → portada de un examen: indicaciones, mis intentos y botón para empezar
export default function ExamenEstudiante() {
  const { id, idExamen } = useParams()
  const navegar = useNavigate()
  const [d, setD] = useState<Detalle | null>(null)
  const [error, setError] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [empezando, setEmpezando] = useState(false)

  useEffect(() => {
    let activo = true
    api
      .get<Detalle>(`/estudiante/cuestionarios/${idExamen}`)
      .then(({ data }) => activo && setD(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idExamen])

  async function empezar() {
    setEmpezando(true)
    setError('')
    try {
      const { data } = await api.post<{ idEstCuestionario: number }>(`/estudiante/cuestionarios/${idExamen}/intentos`)
      navegar(`/mis-cursos/${id}/intentos/${data.idEstCuestionario}`)
    } catch (err) {
      setError(mensajeDeError(err))
      setConfirmar(false)
      setEmpezando(false)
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

  const estado = estadoExamen(d)
  const quedan = d.intentos - d.intentosUsados

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/mis-cursos/${id}/modulos/${d.leccion.nroModulo}?ver=examenes`}
        className="inline-flex items-center gap-1 text-sm font-bold text-pino-suave hover:text-verde-oscuro"
      >
        <ChevronLeft size={18} /> Módulo {d.leccion.nroModulo}, {d.leccion.nombreLeccion}
      </Link>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-verde-oscuro">{NOMBRE_TIPO[d.tipo] ?? d.tipo}</p>
          <h1 className="text-3xl font-extrabold tracking-tight break-words">{d.titulo}</h1>
        </div>
        <span className={`mt-1.5 shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${estado.clase}`}>{estado.texto}</span>
      </div>
      <p className="mt-1 text-pino-suave">
        {d.grupo.curso?.nomCur}, grupo {d.grupo.nombreGrupo}
      </p>

      {error && (
        <div className="mt-5">
          <Aviso texto={error} />
        </div>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Tiempo', `${d.minutos} min`],
          ['Preguntas', String(d.preguntas)],
          ['Puntaje', `${d.puntajeTotal} pts`],
          ['Intentos', `${d.intentosUsados} de ${d.intentos}`],
        ].map(([t, v]) => (
          <div key={t} className="rounded-xl border border-borde bg-white px-4 py-3">
            <dt className="text-sm text-pino-suave">{t}</dt>
            <dd className="text-lg font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold ring-1 ring-borde">
        <Clock size={15} className="text-pino-suave" /> {disponibilidad(d)}
      </p>

      {d.descripcion && (
        <div className="mt-5 rounded-xl border border-borde bg-white p-5">
          <h2 className="text-sm font-bold text-pino-suave">Indicaciones</h2>
          <p className="mt-1.5 break-words whitespace-pre-line">{d.descripcion}</p>
        </div>
      )}

      <div className="mt-5">
        {d.enCurso ? (
          <Boton onClick={() => navegar(`/mis-cursos/${id}/intentos/${d.enCurso}`)} className="w-full sm:w-auto">
            <Play size={18} /> Continuar mi intento
          </Boton>
        ) : d.puedeEmpezar ? (
          <Boton onClick={() => setConfirmar(true)} className="w-full sm:w-auto">
            <Play size={18} /> {d.intentosUsados ? 'Intentar de nuevo' : 'Empezar examen'}
          </Boton>
        ) : (
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-borde bg-white px-5 py-4 text-pino-suave">
            <Lock size={17} className="shrink-0" /> {d.motivo}
          </p>
        )}
      </div>

      {d.misIntentos.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-extrabold tracking-tight">Mis intentos</h2>
          {d.mejorNota !== null && d.misIntentos.length > 1 && (
            <p className="mt-0.5 text-pino-suave">Vale tu mejor nota: {puntos(d.mejorNota)} puntos.</p>
          )}
          <ul className="mt-3 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
            {d.misIntentos.map((i, n) => (
              <li key={i.idEstCuestionario}>
                <Link to={`/mis-cursos/${id}/intentos/${i.idEstCuestionario}`} className="flex items-center gap-3 px-4 py-3 hover:bg-niebla/60">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">Intento {n + 1}</p>
                    <p className="text-sm text-pino-suave">
                      {i.enCurso ? `Empezaste ${momento(i.inicio)}` : `Entregado ${momento(i.entrega ?? i.inicio)}`}
                    </p>
                    {i.comentario && <p className="text-sm break-words text-pino-suave">Docente: "{i.comentario}"</p>}
                  </div>
                  <span className="shrink-0 font-extrabold tabular-nums">
                    {i.enCurso ? 'En curso' : i.nota !== null ? `${puntos(i.nota)} / ${d.puntajeTotal}` : ''}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-pino-suave" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Modal titulo="¿Empezar el examen?" abierto={confirmar} onCerrar={() => setConfirmar(false)}>
        <div className="space-y-4">
          <ul className="list-disc space-y-1.5 pl-5 text-pino-suave">
            <li>
              Tendrás <strong className="text-pino">{d.minutos} minutos</strong>. El tiempo sigue corriendo aunque cierres la página.
            </li>
            <li>Tus respuestas se guardan solas cada vez que marcas una opción.</li>
            {!d.volverAtras && <li>No podrás volver a las preguntas anteriores.</li>}
            {quedan > 1 ? <li>Te quedan {quedan} intentos; vale tu mejor nota.</li> : <li>Es tu último intento.</li>}
          </ul>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => setConfirmar(false)}>
              Ahora no
            </Boton>
            <Boton onClick={empezar} cargando={empezando}>
              Empezar
            </Boton>
          </div>
        </div>
      </Modal>
    </div>
  )
}

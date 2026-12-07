import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Download, LoaderCircle } from 'lucide-react'
import { mensajeDeError, api } from '../lib/api'
import { descargarArchivo } from '../lib/descargar'
import Avatar from '../components/Avatar'
import { Aviso, Boton, Campo } from '../components/ui'
import { diaMes, ESTILO_ESTADO, fechaCompleta } from './asistencia'
import type { DatosAsistencia } from './asistencia'

interface Props {
  endpoint: string // devuelve DatosAsistencia
  endpointExcel: string
  version?: number // al cambiar, vuelve a cargar (ej. después de tomar asistencia)
  acciones?: ReactNode // botones extra (ej. "Tomar asistencia")
  onElegirFecha?: (idAsistencia: number) => void // clic en una fecha para editarla
  enlazarAlumnos?: boolean // nombre del alumno lleva a su ficha (solo administrador)
  onCargado?: (datos: DatosAsistencia) => void
}

// Rango de fechas + tabla de asistencia (alumnos × fechas) + descarga en Excel
export default function VistaAsistencia({ endpoint, endpointExcel, version = 0, acciones, onElegirFecha, enlazarAlumnos, onCargado }: Props) {
  const [datos, setDatos] = useState<DatosAsistencia | null>(null)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [rango, setRango] = useState<{ desde?: string; hasta?: string }>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [descargando, setDescargando] = useState(false)

  useEffect(() => {
    let activo = true
    api
      .get<DatosAsistencia>(endpoint, { params: rango })
      .then(({ data }) => {
        if (!activo) return
        setDatos(data)
        setDesde(data.desde)
        setHasta(data.hasta)
        setError('')
        onCargado?.(data)
      })
      .catch((err) => activo && setError(mensajeDeError(err)))
      .finally(() => activo && setCargando(false))
    return () => {
      activo = false
    }
  }, [endpoint, rango, version, onCargado])

  async function descargar() {
    setDescargando(true)
    try {
      await descargarArchivo(endpointExcel, { desde: datos?.desde, hasta: datos?.hasta }, 'asistencia.xlsx')
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setDescargando(false)
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-xl border border-borde bg-white p-4 sm:flex-row sm:items-end">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-md">
          <Campo id="desde" etiqueta="Desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          <Campo id="hasta" etiqueta="Hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <Boton
          variante="secundario"
          onClick={() => {
            setCargando(true)
            setRango({ desde, hasta })
          }}
          disabled={!desde || !hasta}
        >
          Ver asistencia
        </Boton>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Boton variante="secundario" onClick={descargar} cargando={descargando} disabled={!datos || datos.estudiantes.length === 0}>
            <Download size={18} /> Excel
          </Boton>
          {acciones}
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <Aviso texto={error} />
        </div>
      )}

      {cargando && !datos ? (
        <div className="grid place-items-center py-20 text-verde">
          <LoaderCircle className="animate-spin" size={30} />
        </div>
      ) : datos && datos.estudiantes.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center">
          <p className="font-bold">Este módulo no tiene alumnos.</p>
        </div>
      ) : (
        datos && (
          <div className={`mt-5 ${cargando ? 'opacity-60' : ''}`}>
            {datos.fechas.length === 0 && (
              <p className="mb-3 rounded-xl bg-niebla px-4 py-3 text-sm text-pino-suave">
                No se tomó asistencia entre el {fechaCompleta(datos.desde)} y el {fechaCompleta(datos.hasta)}.
              </p>
            )}

            <div className="overflow-x-auto rounded-xl border border-borde bg-white">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-sm text-pino-suave">
                    <th className="sticky left-0 z-10 bg-white px-4 py-3 font-semibold">
                      {datos.estudiantes.length} {datos.estudiantes.length === 1 ? 'alumno' : 'alumnos'}
                    </th>
                    {datos.fechas.map((f) => (
                      <th key={f.idAsistencia} className="px-1.5 py-3 text-center font-semibold tabular-nums" title={f.observacion ?? undefined}>
                        {onElegirFecha ? (
                          <button
                            onClick={() => onElegirFecha(f.idAsistencia)}
                            className="rounded-md px-1.5 py-0.5 text-verde-oscuro underline decoration-dotted underline-offset-4 hover:bg-menta"
                            title="Editar esta asistencia"
                          >
                            {diaMes(f.fecha)}
                          </button>
                        ) : (
                          diaMes(f.fecha)
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde border-t border-borde">
                  {datos.estudiantes.map((e) => (
                    <tr key={e.idEstudiante}>
                      <td className="sticky left-0 z-10 bg-white px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar nombre={e.nomEst} foto={e.fotoEst} />
                          <div className="min-w-0">
                            {enlazarAlumnos ? (
                              <Link to={`/estudiantes/${e.idEstudiante}`} className="block font-bold whitespace-nowrap hover:text-verde-oscuro hover:underline">
                                {e.nomEst}
                              </Link>
                            ) : (
                              <p className="font-bold whitespace-nowrap">{e.nomEst}</p>
                            )}
                            <p className="text-sm text-pino-suave">Doc. {e.nroDoc}</p>
                          </div>
                        </div>
                      </td>
                      {datos.fechas.map((f) => {
                        const estado = ESTILO_ESTADO[e.asistencias[f.idAsistencia] ?? '']
                        return (
                          <td key={f.idAsistencia} className="px-1.5 py-3 text-center">
                            {estado ? (
                              <span title={estado.texto} className={`inline-grid size-8 place-items-center rounded-lg text-sm font-extrabold ${estado.clase}`}>
                                {estado.letra}
                              </span>
                            ) : (
                              <span className="text-pino-suave/40" title="Sin registro">
                                ·
                              </span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {datos.fechas.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-pino-suave">
                {Object.values(ESTILO_ESTADO).map((e) => (
                  <span key={e.letra} className="inline-flex items-center gap-2">
                    <span className={`inline-grid size-6 place-items-center rounded-md text-xs font-extrabold ${e.clase}`}>{e.letra}</span>
                    {e.texto}
                  </span>
                ))}
                {onElegirFecha && <span>Toca una fecha para editarla.</span>}
              </div>
            )}
          </div>
        )
      )}
    </div>
  )
}

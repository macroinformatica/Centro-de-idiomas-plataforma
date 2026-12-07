import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BellRing, CheckCheck, ExternalLink, LoaderCircle, MessageCircle, Search } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { formatoFecha, formatoSoles } from '../lib/dinero'
import { useEmpresa } from '../lib/empresa'
import { enlaceWhatsApp, numeroWhatsApp, primerNombre } from '../lib/whatsapp'
import Avatar from '../components/Avatar'
import { Aviso } from '../components/ui'

interface Base {
  idCredito: number
  saldo: number
  curso: string | null
  ultimoRecordatorio: string | null
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string; telEst: string | null; fotoEst: string | null } | null
}
interface Vencida extends Base {
  vencido: number
  cuotasVencidas: number
  desde: string
  diasAtraso: number
}
interface PorVencer extends Base {
  fecha: string
  monto: number
  enDias: number
  tieneVencidas: boolean
}
type Datos =
  | { ver: 'vencidas'; hoy: string; total: number; alumnos: number; filas: Vencida[] }
  | { ver: 'por-vencer'; hoy: string; hasta: string; total: number; filas: PorVencer[] }

const PESTANAS = [
  { id: 'vencidas', texto: 'Vencidas' },
  { id: 'por-vencer', texto: 'Por vencer' },
] as const

// Administrador → Cobranza: quién debe y quién está por vencer, con recordatorio por WhatsApp
export default function Cobranza() {
  const [busqueda, setBusqueda] = useSearchParams()
  const ver = busqueda.get('ver') === 'por-vencer' ? 'por-vencer' : 'vencidas'
  const dias = busqueda.get('dias') ?? '7'
  const [buscar, setBuscar] = useState('')
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState('')
  const [enviados, setEnviados] = useState<Set<number>>(new Set())
  const empresa = useEmpresa()

  useEffect(() => {
    let activo = true
    const t = setTimeout(() => {
      api
        .get(`/cobranza`, { params: { ver, dias, buscar } })
        .then(({ data }) => {
          if (!activo) return
          setError('')
          setDatos({ ...data, ver })
        })
        .catch((err) => activo && setError(mensajeDeError(err)))
    }, 250)
    return () => {
      activo = false
      clearTimeout(t)
    }
  }, [ver, dias, buscar])

  function mensaje(f: Vencida | PorVencer) {
    const nombre = primerNombre(f.estudiante?.nomEst ?? '')
    const curso = f.curso ? ` del curso ${f.curso}` : ''
    return 'vencido' in f
      ? `Hola ${nombre}, te saludamos de ${empresa.nombre}. Te recordamos que tienes ${
          f.cuotasVencidas === 1 ? 'una cuota vencida' : `${f.cuotasVencidas} cuotas vencidas`
        }${curso} por ${formatoSoles(f.vencido)} (desde el ${formatoFecha(f.desde)}). Puedes acercarte a pagar o escribirnos si necesitas ayuda. ¡Gracias!`
      : `Hola ${nombre}, te saludamos de ${empresa.nombre}. Te recordamos que tu cuota${curso} de ${formatoSoles(f.monto)} vence el ${formatoFecha(
          f.fecha,
        )}. ¡Gracias por estar al día!`
  }

  // Abre WhatsApp y deja constancia en las observaciones del crédito
  function recordar(f: Vencida | PorVencer, numero: string) {
    window.open(enlaceWhatsApp(numero, mensaje(f)), '_blank', 'noopener')
    const detalle =
      'vencido' in f ? `cuota vencida de ${formatoSoles(f.vencido)}` : `cuota de ${formatoSoles(f.monto)} que vence el ${formatoFecha(f.fecha)}`
    api
      .post(`/creditos/${f.idCredito}/recordatorio`, { detalle })
      .then(() => setEnviados((e) => new Set(e).add(f.idCredito)))
      .catch((err) => setError(mensajeDeError(err)))
  }

  const actual = datos?.ver === ver ? datos : null

  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">Cobranza</h1>
      <p className="mt-1 text-pino-suave">Cuotas vencidas y por vencer. Envía el recordatorio por WhatsApp con un clic.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Qué cuotas ver" className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-borde">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={ver === p.id}
              onClick={() => setBusqueda(p.id === 'vencidas' ? {} : { ver: p.id, dias }, { replace: true })}
              className={`flex-1 rounded-lg px-4 py-2 font-bold sm:flex-none ${ver === p.id ? 'bg-pino text-white' : 'text-pino-suave hover:text-pino'}`}
            >
              {p.texto}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {ver === 'por-vencer' && (
            <select
              aria-label="Cuántos días adelante"
              value={dias}
              onChange={(e) => setBusqueda({ ver, dias: e.target.value }, { replace: true })}
              className="rounded-lg border border-borde bg-white px-3 py-2 text-[15px] focus:border-verde focus:outline-none"
            >
              <option value="7">Próximos 7 días</option>
              <option value="15">Próximos 15 días</option>
              <option value="30">Próximos 30 días</option>
            </select>
          )}
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-pino-suave" />
            <input
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Alumno, DNI o curso"
              aria-label="Buscar en cobranza"
              className="w-full rounded-lg border border-borde bg-white py-2 pr-3 pl-10 text-[15px] focus:border-verde focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <Aviso texto={error} />
        </div>
      )}

      {!actual ? (
        !error && (
          <div className="grid place-items-center py-20 text-verde">
            <LoaderCircle className="animate-spin" size={30} />
          </div>
        )
      ) : (
        <>
          <p className="mt-5 text-pino-suave">
            {actual.ver === 'vencidas' ? (
              <>
                <strong className="text-lg text-error tabular-nums">{formatoSoles(actual.total)}</strong> vencidos ·{' '}
                {actual.alumnos} {actual.alumnos === 1 ? 'alumno' : 'alumnos'}
              </>
            ) : (
              <>
                <strong className="text-lg text-pino tabular-nums">{formatoSoles(actual.total)}</strong> por cobrar hasta el{' '}
                {formatoFecha(actual.hasta)}
              </>
            )}
          </p>

          {actual.filas.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
              {buscar
                ? 'Nada coincide con la búsqueda.'
                : actual.ver === 'vencidas'
                  ? 'No hay cuotas vencidas. Todos están al día.'
                  : 'Ninguna cuota vence en este periodo.'}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
              {actual.filas.map((f) => {
                const numero = numeroWhatsApp(f.estudiante?.telEst)
                const recordado = enviados.has(f.idCredito) || f.ultimoRecordatorio === actual.hoy
                return (
                  <li key={`${f.idCredito}-${'fecha' in f ? f.fecha : ''}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="hidden sm:block">
                        <Avatar nombre={f.estudiante?.nomEst ?? '?'} foto={f.estudiante?.fotoEst} />
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`/estudiantes/${f.estudiante?.idEstudiante}`}
                          className="block truncate font-bold hover:text-verde-oscuro hover:underline"
                        >
                          {f.estudiante?.nomEst}
                        </Link>
                        <p className="truncate text-sm text-pino-suave">
                          {f.curso} · {f.estudiante?.telEst || 'sin teléfono'}
                        </p>
                        {f.ultimoRecordatorio && (
                          <p className="flex items-center gap-1 text-xs text-pino-suave">
                            <BellRing size={12} /> Último recordatorio: {formatoFecha(f.ultimoRecordatorio)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:justify-end">
                      <div className="min-w-0 flex-1 sm:flex-none sm:text-right">
                        {'vencido' in f ? (
                          <>
                            <p className="font-extrabold text-error tabular-nums">{formatoSoles(f.vencido)}</p>
                            <p className="text-xs text-pino-suave">
                              {f.cuotasVencidas} {f.cuotasVencidas === 1 ? 'cuota' : 'cuotas'} · {f.diasAtraso}{' '}
                              {f.diasAtraso === 1 ? 'día' : 'días'} de atraso
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-extrabold tabular-nums">{formatoSoles(f.monto)}</p>
                            <p className="text-xs text-pino-suave">
                              Vence {f.enDias === 0 ? 'hoy' : f.enDias === 1 ? 'mañana' : `el ${formatoFecha(f.fecha)}`}
                              {f.tieneVencidas && <span className="font-bold text-error"> · tiene vencidas</span>}
                            </p>
                          </>
                        )}
                      </div>
                      {numero ? (
                        <button
                          onClick={() => recordar(f, numero)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold ${
                            recordado ? 'bg-menta text-verde-oscuro' : 'bg-[#25d366] text-white hover:brightness-95'
                          }`}
                          title="Abre WhatsApp con el mensaje listo"
                        >
                          {recordado ? <CheckCheck size={17} /> : <MessageCircle size={17} />}
                          {recordado ? 'Enviado hoy' : 'WhatsApp'}
                        </button>
                      ) : (
                        <span className="shrink-0 rounded-lg px-3 py-2 text-sm text-pino-suave/70" title="Agrega el celular en la ficha del alumno">
                          Sin celular
                        </span>
                      )}
                      <Link
                        to={`/creditos/${f.idCredito}`}
                        className="shrink-0 rounded-lg p-2 text-pino-suave hover:bg-menta hover:text-verde-oscuro"
                        aria-label={`Ver crédito de ${f.estudiante?.nomEst}`}
                        title="Ver crédito y cobrar"
                      >
                        <ExternalLink size={18} />
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

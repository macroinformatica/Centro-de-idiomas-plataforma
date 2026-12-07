import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { BadgeCheck, LoaderCircle, ShieldX } from 'lucide-react'
import { api } from '../lib/api'
import { formatoFecha } from '../lib/dinero'
import Marca from '../components/Marca'

type Resultado =
  | { valido: false }
  | {
      valido: true
      documento: string
      emitido: string
      estudiante: string
      documentoIdentidad: string
      curso: string
      institucion: string
    }

// Página pública que abre el código QR de constancias y certificados
export default function Verificar() {
  const { codigo = '' } = useParams()
  const [r, setR] = useState<Resultado | null>(null)
  const [sinConexion, setSinConexion] = useState(false)

  useEffect(() => {
    let activo = true
    api
      .get<Resultado>(`/verificar/${encodeURIComponent(codigo)}`)
      .then(({ data }) => activo && setR(data))
      .catch(() => activo && setSinConexion(true))
    return () => {
      activo = false
    }
  }, [codigo])

  return (
    <div className="grid min-h-dvh place-items-center bg-niebla px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Marca />
        </div>
        <div className="rounded-2xl border border-borde bg-white p-6 shadow-[0_20px_50px_-30px_rgba(23,66,58,0.35)]">
          {sinConexion ? (
            <p className="text-center text-pino-suave">No se pudo consultar el documento. Inténtalo en unos minutos.</p>
          ) : !r ? (
            <div className="grid place-items-center py-10 text-verde">
              <LoaderCircle className="animate-spin" size={30} />
            </div>
          ) : r.valido ? (
            <>
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-menta text-verde-oscuro">
                  <BadgeCheck size={28} />
                </span>
                <div>
                  <p className="text-xl font-extrabold tracking-tight">Documento auténtico</p>
                  <p className="text-sm text-pino-suave">Emitido por {r.institucion}</p>
                </div>
              </div>
              <dl className="mt-5 divide-y divide-borde rounded-xl border border-borde">
                {[
                  ['Documento', r.documento],
                  ['Estudiante', r.estudiante],
                  ['Identificación', r.documentoIdentidad],
                  ['Curso', r.curso],
                  ['Fecha de emisión', formatoFecha(r.emitido)],
                ].map(([t, v]) => (
                  <div key={t} className="flex justify-between gap-4 px-4 py-2.5">
                    <dt className="text-sm text-pino-suave">{t}</dt>
                    <dd className="text-right font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-center text-xs break-all text-pino-suave">Código {codigo}</p>
            </>
          ) : (
            <div className="text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-error/10 text-error">
                <ShieldX size={28} />
              </span>
              <p className="mt-3 text-xl font-extrabold tracking-tight">Código no válido</p>
              <p className="mt-1 text-pino-suave">
                Este código no corresponde a ningún documento emitido por la institución. Revisa que esté bien escrito.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

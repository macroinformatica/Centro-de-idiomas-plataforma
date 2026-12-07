import { useEffect, useState } from 'react'
import { Award, FileBadge, FileText, LoaderCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { abrirPdf } from '../lib/descargar'
import Modal from './Modal'
import { Aviso } from './ui'

interface Props {
  idMatricula: number
  curso: string
  onCerrar: () => void
}

// Ventana con los documentos PDF de una matrícula: libreta, constancia y certificado
export default function DocumentosMatricula({ idMatricula, curso, onCerrar }: Props) {
  const [estado, setEstado] = useState<{ modulos: number; certificado: string | null } | null>(null)
  const [abriendo, setAbriendo] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    api
      .get<{ modulos: number; certificado: string | null }>(`/matriculas/${idMatricula}/documentos`)
      .then(({ data }) => activo && setEstado(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [idMatricula])

  async function abrir(doc: string) {
    setError('')
    setAbriendo(doc)
    try {
      await abrirPdf(`/matriculas/${idMatricula}/${doc}.pdf`)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setAbriendo(null)
    }
  }

  const opciones: { id: string; titulo: string; detalle: string; icono: LucideIcon; bloqueo: string | null }[] = estado
    ? [
        {
          id: 'libreta',
          titulo: 'Libreta de notas',
          detalle: 'Notas y asistencia de cada módulo, con el promedio.',
          icono: FileText,
          bloqueo: estado.modulos ? null : 'La matrícula no tiene módulos.',
        },
        {
          id: 'constancia',
          titulo: 'Constancia de estudios',
          detalle: 'Indica que está matriculado y en qué módulo va. Lleva código QR.',
          icono: FileBadge,
          bloqueo: null,
        },
        {
          id: 'certificado',
          titulo: 'Certificado',
          detalle: 'Al terminar el curso con todos los módulos aprobados. Lleva código QR.',
          icono: Award,
          bloqueo: estado.certificado,
        },
      ]
    : []

  return (
    <Modal titulo={`Documentos · ${curso}`} abierto onCerrar={onCerrar}>
      {error && (
        <div className="mb-4">
          <Aviso texto={error} />
        </div>
      )}
      {!estado ? (
        !error && (
          <div className="grid place-items-center py-10 text-verde">
            <LoaderCircle className="animate-spin" size={26} />
          </div>
        )
      ) : (
        <ul className="space-y-2">
          {opciones.map((o) => (
            <li key={o.id}>
              <button
                onClick={() => abrir(o.id)}
                disabled={Boolean(o.bloqueo) || abriendo !== null}
                className="flex w-full items-start gap-3 rounded-xl border border-borde p-3 text-left hover:border-verde hover:bg-menta/40 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-borde disabled:hover:bg-transparent"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-menta text-verde-oscuro">
                  {abriendo === o.id ? <LoaderCircle size={19} className="animate-spin" /> : <o.icono size={19} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{o.titulo}</span>
                  <span className="block text-sm text-pino-suave">{o.bloqueo ?? o.detalle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

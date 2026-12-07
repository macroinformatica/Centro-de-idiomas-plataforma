import { useState } from 'react'
import type { FormEvent } from 'react'
import { FileUp, Link2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import Modal from '../components/Modal'
import { Aviso, Boton, Campo } from '../components/ui'
import { nombreVisible } from '../academico/tareas'
import { FORMATOS_MATERIAL, MAXIMO_MB, pesoTexto } from './tipos'
import type { Material } from './tipos'

interface Props {
  idGrupo: string
  nroModulo: string
  material: Material | null // null = nuevo
  onCerrar: () => void
  onGuardado: (mensaje: string) => void
}

const TIPOS = [
  { valor: 'ARCHIVO' as const, texto: 'Archivo', icono: FileUp },
  { valor: 'ENLACE' as const, texto: 'Enlace', icono: Link2 },
]

// Compartir o editar material del curso: un archivo o un enlace (YouTube, Drive, una página…)
export default function FormMaterial({ idGrupo, nroModulo, material, onCerrar, onGuardado }: Props) {
  const [f, setF] = useState({
    titulo: material?.titulo ?? '',
    descripcion: material?.descripcion ?? '',
    tipo: material?.tipo ?? ('ARCHIVO' as 'ARCHIVO' | 'ENLACE'),
    enlace: material?.enlace ?? '',
    visible: material?.visible ?? true,
  })
  const [archivo, setArchivo] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [progreso, setProgreso] = useState<number | null>(null)

  function elegir(a: File | undefined) {
    setError('')
    if (!a) return
    const ext = a.name.slice(a.name.lastIndexOf('.')).toLowerCase()
    if (!FORMATOS_MATERIAL.includes(ext)) {
      return setError('Ese formato no se puede subir. Usa PDF, Word, PowerPoint, Excel, imágenes o audios. Para videos, comparte el enlace.')
    }
    if (a.size > MAXIMO_MB * 1024 * 1024) {
      return setError(
        `El archivo pesa ${pesoTexto(a.size)}; el máximo es ${MAXIMO_MB} MB. Para archivos grandes, súbelo a Drive y comparte el enlace.`,
      )
    }
    setArchivo(a)
    // Si aún no hay título, se propone el nombre del archivo
    if (!f.titulo.trim())
      setF((x) => ({
        ...x,
        titulo: a.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .slice(0, 120),
      }))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (f.tipo === 'ARCHIVO' && !archivo && !(material?.tipo === 'ARCHIVO' && material.archivo))
      return setError('Elige el archivo que quieres compartir.')
    if (f.tipo === 'ENLACE' && !/^https?:\/\//i.test(f.enlace.trim())) return setError('Pega un enlace que empiece con https://')
    const datos = new FormData()
    datos.append('titulo', f.titulo)
    datos.append('descripcion', f.descripcion)
    datos.append('tipo', f.tipo)
    datos.append('visible', String(f.visible))
    if (f.tipo === 'ENLACE') datos.append('enlace', f.enlace.trim())
    if (f.tipo === 'ARCHIVO' && archivo) datos.append('archivo', archivo)
    setProgreso(0)
    try {
      const opciones = {
        onUploadProgress: (p: { progress?: number }) => setProgreso(Math.round((p.progress ?? 0) * 100)),
      }
      if (material) await api.patch(`/docente/materiales/${material.idMaterial}`, datos, opciones)
      else await api.post(`/docente/grupos/${idGrupo}/modulos/${nroModulo}/materiales`, datos, opciones)
      onGuardado(
        material ? 'Material actualizado.' : f.visible ? 'Material compartido. Tus alumnos ya pueden verlo.' : 'Material guardado como oculto.',
      )
    } catch (err) {
      setError(mensajeDeError(err))
      setProgreso(null)
    }
  }

  const archivoActual = material?.tipo === 'ARCHIVO' && material.archivo ? nombreVisible(material.archivo) : null
  const subiendo = progreso !== null

  return (
    <Modal titulo={material ? 'Editar material' : 'Compartir material'} abierto onCerrar={onCerrar} ancho="grande">
      <form onSubmit={guardar} className="space-y-5">
        {error && <Aviso texto={error} />}

        <div role="radiogroup" aria-label="Qué vas a compartir" className="grid grid-cols-2 gap-1 rounded-xl bg-niebla p-1">
          {TIPOS.map((t) => (
            <button
              key={t.valor}
              type="button"
              role="radio"
              aria-checked={f.tipo === t.valor}
              onClick={() => setF({ ...f, tipo: t.valor })}
              className={`inline-flex items-center justify-center gap-2 rounded-lg py-2 font-bold transition-colors ${
                f.tipo === t.valor ? 'bg-white text-verde-oscuro shadow-sm' : 'text-pino-suave hover:text-pino'
              }`}
            >
              <t.icono size={17} /> {t.texto}
            </button>
          ))}
        </div>

        {f.tipo === 'ARCHIVO' ? (
          <label
            htmlFor="archivoMaterial"
            className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors hover:border-verde hover:bg-menta/40 ${
              archivo ? 'border-verde bg-menta/40' : 'border-borde'
            }`}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={(ev) => {
              ev.preventDefault()
              elegir(ev.dataTransfer.files[0])
            }}
          >
            <FileUp size={26} className="text-verde" />
            {archivo ? (
              <>
                <span className="max-w-full truncate font-bold">{archivo.name}</span>
                <span className="text-sm text-pino-suave">{pesoTexto(archivo.size)} · toca para cambiarlo</span>
              </>
            ) : archivoActual ? (
              <>
                <span className="max-w-full truncate font-bold">{archivoActual}</span>
                <span className="text-sm text-pino-suave">Toca para reemplazarlo</span>
              </>
            ) : (
              <>
                <span className="font-bold">Elige el archivo</span>
                <span className="text-sm text-pino-suave">
                  o arrástralo aquí · PDF, Word, PowerPoint, Excel, imágenes o audios, hasta {MAXIMO_MB} MB
                </span>
              </>
            )}
            <input
              id="archivoMaterial"
              type="file"
              accept={FORMATOS_MATERIAL.join(',')}
              className="sr-only"
              onChange={(ev) => {
                elegir(ev.target.files?.[0])
                ev.target.value = ''
              }}
            />
          </label>
        ) : (
          <div>
            <Campo
              id="enlace"
              etiqueta="Enlace"
              type="url"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              maxLength={500}
              value={f.enlace}
              onChange={(e) => setF({ ...f, enlace: e.target.value })}
              required
            />
            <p className="mt-1 text-sm text-pino-suave">
              Videos de YouTube se ven dentro del sistema. También sirven Google Drive, Quizlet o cualquier página.
            </p>
          </div>
        )}

        <Campo
          id="tituloMaterial"
          etiqueta="Título"
          maxLength={120}
          value={f.titulo}
          onChange={(e) => setF({ ...f, titulo: e.target.value })}
          required
        />

        <label htmlFor="descripcionMaterial" className="block">
          <span className="mb-1.5 block text-sm font-bold">Descripción (opcional)</span>
          <textarea
            id="descripcionMaterial"
            rows={2}
            maxLength={250}
            value={f.descripcion}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            placeholder="Ej.: Escúchalo antes de la clase del jueves."
            className="w-full rounded-lg border border-borde px-3.5 py-2.5 text-[15px] placeholder:text-pino-suave/60 focus:border-verde focus:outline-none focus:ring-3 focus:ring-verde/15"
          />
          <span className="mt-1 block text-right text-xs text-pino-suave tabular-nums">{f.descripcion.length}/250</span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-borde p-3.5">
          <input
            type="checkbox"
            checked={f.visible}
            onChange={(e) => setF({ ...f, visible: e.target.checked })}
            className="mt-1 size-4 accent-verde"
          />
          <span>
            <span className="block font-bold">Visible para los alumnos</span>
            <span className="block text-sm text-pino-suave">Desmárcalo para dejarlo listo y mostrarlo después.</span>
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <Boton type="button" variante="secundario" onClick={onCerrar} disabled={subiendo}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={subiendo}>
            {subiendo && progreso < 100 && archivo ? `Subiendo ${progreso}%` : material ? 'Guardar cambios' : 'Compartir'}
          </Boton>
        </div>
      </form>
    </Modal>
  )
}

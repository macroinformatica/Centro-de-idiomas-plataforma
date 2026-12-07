import { useCallback, useEffect, useState } from 'react'
import { Eye, EyeOff, LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react'
import { api, mensajeDeError } from '../lib/api'
import { Aviso, Boton } from '../components/ui'
import FormMaterial from './FormMaterial'
import TarjetaMaterial from './TarjetaMaterial'
import type { Material } from './tipos'

const icono = 'grid size-9 place-items-center rounded-lg text-pino-suave hover:bg-niebla hover:text-pino'

// Docente → pestaña "Material": lo que comparte con los alumnos de este módulo
export default function TabMaterial({ idGrupo, nroModulo }: { idGrupo: string; nroModulo: string }) {
  const [lista, setLista] = useState<Material[] | null>(null)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [form, setForm] = useState<{ material: Material | null } | null>(null)
  const [borrar, setBorrar] = useState<number | null>(null)

  const url = `/docente/grupos/${idGrupo}/modulos/${nroModulo}/materiales`

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Material[]>(url)
      setLista(data)
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }, [url])

  useEffect(() => {
    let activo = true
    api
      .get<Material[]>(url)
      .then(({ data }) => activo && setLista(data))
      .catch((err) => activo && setError(mensajeDeError(err)))
    return () => {
      activo = false
    }
  }, [url])

  useEffect(() => {
    if (!exito) return
    const t = setTimeout(() => setExito(''), 3500)
    return () => clearTimeout(t)
  }, [exito])

  async function alternar(m: Material) {
    setError('')
    try {
      await api.patch(`/docente/materiales/${m.idMaterial}/visible`, {
        visible: !m.visible,
      })
      setExito(m.visible ? 'Material oculto para los alumnos.' : 'Material visible para los alumnos.')
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  async function eliminar(id: number) {
    setError('')
    try {
      await api.delete(`/docente/materiales/${id}`)
      setBorrar(null)
      setExito('Material eliminado.')
      await cargar()
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  if (!lista) {
    return error ? (
      <Aviso texto={error} />
    ) : (
      <div className="grid place-items-center py-16 text-verde">
        <LoaderCircle className="animate-spin" size={28} />
      </div>
    )
  }

  const visibles = lista.filter((m) => m.visible).length

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-pino-suave">
          {lista.length === 0
            ? 'Comparte guías, audios, presentaciones o videos con tus alumnos.'
            : `${visibles} de ${lista.length} ${lista.length === 1 ? 'material visible' : 'materiales visibles'} para los alumnos.`}
        </p>
        <Boton onClick={() => setForm({ material: null })} className="shrink-0">
          <Plus size={18} /> Compartir material
        </Boton>
      </div>

      {(exito || error) && (
        <div className="mt-4">
          <Aviso texto={exito || error} tipo={exito ? 'exito' : 'error'} />
        </div>
      )}

      {lista.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
          Aún no compartiste material en este módulo.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-white">
          {lista.map((m) => (
            <TarjetaMaterial
              key={m.idMaterial}
              m={m}
              acciones={
                borrar === m.idMaterial ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Boton variante="peligro" className="!px-3 !py-1.5 text-sm" onClick={() => eliminar(m.idMaterial)}>
                      Eliminar
                    </Boton>
                    <button onClick={() => setBorrar(null)} className="px-2 text-sm font-bold text-pino-suave hover:text-pino">
                      No
                    </button>
                  </div>
                ) : (
                  <div className="flex shrink-0">
                    <button
                      onClick={() => alternar(m)}
                      className={icono}
                      aria-label={m.visible ? 'Ocultar a los alumnos' : 'Mostrar a los alumnos'}
                      title={m.visible ? 'Ocultar' : 'Mostrar'}
                    >
                      {m.visible ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                    <button onClick={() => setForm({ material: m })} className={icono} aria-label="Editar material" title="Editar">
                      <Pencil size={17} />
                    </button>
                    <button
                      onClick={() => setBorrar(m.idMaterial)}
                      className={`${icono} hover:!text-error`}
                      aria-label="Eliminar material"
                      title="Eliminar"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                )
              }
            />
          ))}
        </ul>
      )}

      {form && (
        <FormMaterial
          idGrupo={idGrupo}
          nroModulo={nroModulo}
          material={form.material}
          onCerrar={() => setForm(null)}
          onGuardado={(mensaje) => {
            setForm(null)
            setExito(mensaje)
            void cargar()
          }}
        />
      )}
    </div>
  )
}

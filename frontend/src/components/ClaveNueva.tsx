import { useState } from 'react'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'
import { Campo } from './ui'
import { reglasClave } from '../lib/clave'

// Nueva contraseña + confirmación, con la lista de reglas que se va marcando
export default function ClaveNueva({
  valor,
  confirmar,
  onValor,
  onConfirmar,
  nroDoc,
}: {
  valor: string
  confirmar: string
  onValor: (v: string) => void
  onConfirmar: (v: string) => void
  nroDoc?: string
}) {
  const [ver, setVer] = useState(false)
  const reglas = reglasClave(valor, nroDoc)

  return (
    <div className="space-y-4">
      <div className="relative">
        <Campo
          id="claveNueva"
          etiqueta="Nueva contraseña"
          type={ver ? 'text' : 'password'}
          autoComplete="new-password"
          maxLength={72}
          value={valor}
          onChange={(e) => onValor(e.target.value)}
          className="pr-11"
          required
        />
        <button
          type="button"
          onClick={() => setVer((v) => !v)}
          className="absolute right-2 bottom-2 rounded-md p-1.5 text-pino-suave"
          aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        >
          {ver ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <ul className="space-y-1 text-sm" aria-label="Requisitos de la contraseña">
        {reglas.map((r) => (
          <li key={r.texto} className={`flex items-center gap-2 ${r.ok ? 'text-verde-oscuro' : 'text-pino-suave'}`}>
            {r.ok ? <Check size={15} /> : <Circle size={11} className="mx-0.5" />}
            {r.texto}
          </li>
        ))}
      </ul>
      <Campo
        id="claveConfirmar"
        etiqueta="Repite la nueva contraseña"
        type={ver ? 'text' : 'password'}
        autoComplete="new-password"
        maxLength={72}
        value={confirmar}
        onChange={(e) => onConfirmar(e.target.value)}
        required
      />
      {confirmar && confirmar !== valor && <p className="-mt-2 text-sm font-semibold text-error">No coincide con la nueva contraseña.</p>}
    </div>
  )
}

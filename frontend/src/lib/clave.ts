// Mismas reglas que el backend: 8 caracteres, letras y números, sin el número de documento
export function reglasClave(clave: string, nroDoc?: string) {
  return [
    { texto: 'Al menos 8 caracteres', ok: clave.length >= 8 },
    { texto: 'Letras y números', ok: /[a-zA-ZñÑ]/.test(clave) && /\d/.test(clave) },
    ...(nroDoc ? [{ texto: 'Que no contenga tu número de documento', ok: clave.length > 0 && !clave.includes(nroDoc) }] : []),
  ]
}

export const claveValida = (clave: string, nroDoc?: string) => reglasClave(clave, nroDoc).every((r) => r.ok)

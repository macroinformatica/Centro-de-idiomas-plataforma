// Enlaces de WhatsApp con el mensaje ya escrito (wa.me abre la app en el celular o WhatsApp Web en la PC)

// "967 151 425" → "51967151425". Devuelve null si no parece un celular.
export function numeroWhatsApp(telefono: string | null | undefined) {
  const digitos = (telefono ?? '').replace(/\D/g, '')
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}` // celular peruano
  if (/^519\d{8}$/.test(digitos)) return digitos
  if (digitos.length >= 10 && digitos.length <= 15) return digitos // número con código de otro país
  return null
}

export const enlaceWhatsApp = (numero: string, mensaje: string) => `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`

// "CARLOS ANGULO" → "Carlos"
export function primerNombre(nombre: string) {
  const n = nombre.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
  return n.charAt(0).toUpperCase() + n.slice(1)
}

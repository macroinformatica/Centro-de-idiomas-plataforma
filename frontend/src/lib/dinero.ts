// Formatos de dinero y fechas usados en pagos y créditos

const soles = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// 1234.5 → "S/ 1,234.50"
export const formatoSoles = (valor: number) => `S/ ${soles.format(valor)}`

// Cálculos en céntimos para evitar errores de redondeo
export const aCentimos = (valor: number) => Math.round(valor * 100)
export const aSoles = (centimos: number) => centimos / 100

// "2026-10-20" → "20/10/2026"
export const formatoFecha = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

// Fecha de hoy en Lima: "2026-10-20"
export const hoyEnLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

// Suma meses o días a una fecha "AAAA-MM-DD" sin problemas de zona horaria.
// Si el día no existe en el mes (ej. 31 de febrero), usa el último día del mes.
export function sumarPeriodo(iso: string, periodo: string, veces: number) {
  const [a, m, d] = iso.split('-').map(Number)
  if (periodo === 'Mensual') {
    const destino = new Date(Date.UTC(a, m - 1 + veces, 1))
    const ultimo = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate()
    destino.setUTCDate(Math.min(d, ultimo))
    return destino.toISOString().slice(0, 10)
  }
  const dias = periodo === 'Quincenal' ? 15 : 7
  return new Date(Date.UTC(a, m - 1, d + dias * veces)).toISOString().slice(0, 10)
}

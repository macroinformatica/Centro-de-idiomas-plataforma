// Mismas reglas de notas que el backend (y que tu Laravel):
// final = nota1×22% + nota2×22% + nota3×22% + examen×34% (entero)

export type Subnotas = [number, number, number]

export const promedio = (s: Subnotas | null) => (s ? Math.round(((s[0] + s[1] + s[2]) / 3) * 100) / 100 : 0)

export function finales(n1: Subnotas | null, n2: Subnotas | null, n3: Subnotas | null, examen: number | null, recuperacion: number | null) {
  const base = promedio(n1) * 0.22 + promedio(n2) * 0.22 + promedio(n3) * 0.22
  return {
    final: Math.round(base + (examen ?? 0) * 0.34),
    final2: recuperacion === null ? null : Math.round(base + recuperacion * 0.34),
  }
}

// Nota vacía en gris
export const claseNota = (n: number | null) => (n === null ? 'text-pino-suave/50' : '')

export const formatoNota = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

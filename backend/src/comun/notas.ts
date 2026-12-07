// Notas de un módulo, con las mismas reglas que tu Laravel:
// - nota1, nota2 y nota3 se guardan como JSON: {"subNota1":"14","subNota2":"15","subNota3":"16"}
// - cada nota es el promedio de sus 3 subnotas (2 decimales)
// - final  = nota1×22% + nota2×22% + nota3×22% + examen×34%  (redondeada a entero)
// - final2 = lo mismo, pero con la nota de recuperación en lugar del examen

export type Subnotas = [number, number, number];

export function leerSubnotas(json: string | null): Subnotas | null {
  if (!json) return null;
  try {
    const d = JSON.parse(json) as Record<string, unknown>;
    const n = [d.subNota1, d.subNota2, d.subNota3].map((v) => Number(v) || 0);
    return [n[0], n[1], n[2]];
  } catch {
    return null;
  }
}

export function escribirSubnotas(s: Subnotas | null): string | null {
  if (!s) return null;
  // Se guardan como texto, igual que Laravel, para que ambos sistemas las lean
  return JSON.stringify({ subNota1: String(s[0]), subNota2: String(s[1]), subNota3: String(s[2]) });
}

const dos = (n: number) => Math.round(n * 100) / 100;

export function promedio(s: Subnotas | null) {
  return s ? dos((s[0] + s[1] + s[2]) / 3) : 0;
}

export function notasFinales(
  n1: Subnotas | null,
  n2: Subnotas | null,
  n3: Subnotas | null,
  examen: number | null,
  recuperacion: number | null,
) {
  const base = promedio(n1) * 0.22 + promedio(n2) * 0.22 + promedio(n3) * 0.22;
  return {
    final: Math.round(base + (examen ?? 0) * 0.34),
    final2: recuperacion === null ? null : Math.round(base + recuperacion * 0.34),
  };
}

// Resumen listo para mostrar
export function resumenModulo(m: {
  nota1: string | null;
  nota2: string | null;
  nota3: string | null;
  notaExamen: unknown;
  notaRecuperacion: unknown;
}) {
  const n1 = leerSubnotas(m.nota1);
  const n2 = leerSubnotas(m.nota2);
  const n3 = leerSubnotas(m.nota3);
  const examen = m.notaExamen === null || m.notaExamen === undefined ? null : Number(m.notaExamen);
  const recuperacion =
    m.notaRecuperacion === null || m.notaRecuperacion === undefined ? null : Number(m.notaRecuperacion);
  const tieneNotas = Boolean(n1 || n2 || n3 || examen !== null);
  return {
    nota1: n1,
    nota2: n2,
    nota3: n3,
    promedio1: promedio(n1),
    promedio2: promedio(n2),
    promedio3: promedio(n3),
    examen,
    recuperacion,
    ...notasFinales(n1, n2, n3, examen, recuperacion),
    tieneNotas,
  };
}

import { formatoNota } from '../academico/notas'
import type { Subnotas } from '../academico/notas'
import type { MisNotas } from './tipos'

// Mis notas del módulo con su desglose (detalle_modulo de Laravel, pero solo las mías)
export default function NotasPropias({ notas }: { notas: MisNotas }) {
  if (!notas.tieneNotas) {
    return (
      <p className="rounded-xl border border-dashed border-borde bg-white px-5 py-12 text-center text-pino-suave">
        Tu docente todavía no registró notas en este módulo.
      </p>
    )
  }

  const filas: { nombre: string; peso: string; sub: Subnotas | null; valor: number | null }[] = [
    { nombre: 'Nota 1', peso: '22 %', sub: notas.nota1, valor: notas.nota1 ? notas.promedio1 : null },
    { nombre: 'Nota 2', peso: '22 %', sub: notas.nota2, valor: notas.nota2 ? notas.promedio2 : null },
    { nombre: 'Nota 3', peso: '22 %', sub: notas.nota3, valor: notas.nota3 ? notas.promedio3 : null },
    { nombre: 'Examen', peso: '34 %', sub: null, valor: notas.examen },
  ]
  const conRecuperacion = notas.recuperacion !== null

  return (
    <div className="grid gap-5 lg:grid-cols-[16rem_1fr] lg:items-start">
      <div className="rounded-xl bg-pino p-5 text-white">
        <p className="text-sm font-semibold text-white/70">{conRecuperacion ? 'Nota final con recuperación' : 'Nota final'}</p>
        <p className="mt-1 text-6xl font-extrabold tabular-nums">{notas.final2 ?? notas.final}</p>
        <p className="mt-1 text-sm text-white/70">de 20</p>
        {conRecuperacion && <p className="mt-3 text-sm text-white/80">Antes de la recuperación: {notas.final}</p>}
      </div>

      <div className="overflow-hidden rounded-xl border border-borde bg-white">
        <table className="w-full text-left">
          <thead>
            <tr className="text-sm text-pino-suave">
              <th className="px-4 py-3 font-semibold">Evaluación</th>
              <th className="hidden px-4 py-3 font-semibold sm:table-cell">Subnotas</th>
              <th className="px-4 py-3 text-right font-semibold">Nota</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-borde border-t border-borde">
            {filas.map((f) => (
              <tr key={f.nombre}>
                <td className="px-4 py-3">
                  <p className="font-bold">{f.nombre}</p>
                  <p className="text-sm text-pino-suave">
                    Vale {f.peso}
                    {f.sub && <span className="sm:hidden"> · {f.sub.join(' · ')}</span>}
                  </p>
                </td>
                <td className="hidden px-4 py-3 text-pino-suave tabular-nums sm:table-cell">{f.sub ? f.sub.join(' · ') : ''}</td>
                <td className={`px-4 py-3 text-right text-lg font-extrabold tabular-nums ${f.valor === null ? 'text-pino-suave/40' : ''}`}>
                  {f.valor === null ? '—' : formatoNota(f.valor)}
                </td>
              </tr>
            ))}
            {conRecuperacion && (
              <tr>
                <td className="px-4 py-3">
                  <p className="font-bold">Recuperación</p>
                  <p className="text-sm text-pino-suave">Reemplaza al examen</p>
                </td>
                <td className="hidden sm:table-cell" />
                <td className="px-4 py-3 text-right text-lg font-extrabold tabular-nums">{formatoNota(notas.recuperacion!)}</td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="border-t border-borde bg-niebla/60 px-4 py-3 text-sm text-pino-suave">
          Cada nota es el promedio de sus 3 subnotas. La final se redondea a entero.
        </p>
      </div>
    </div>
  )
}

import type { EstadoCredito, EstadoCuota } from './tipos'

const CREDITO: Record<EstadoCredito, { texto: string; clase: string }> = {
  PAGADO: { texto: 'Pagado', clase: 'bg-menta text-verde-oscuro' },
  AL_DIA: { texto: 'Al día', clase: 'bg-sky-100 text-sky-800' },
  MORA: { texto: 'En mora', clase: 'bg-error/10 text-error' },
}

const CUOTA: Record<EstadoCuota, { texto: string; clase: string }> = {
  PAGADA: { texto: 'Pagada', clase: 'bg-menta text-verde-oscuro' },
  PARCIAL: { texto: 'Pago parcial', clase: 'bg-amber-100 text-amber-800' },
  PENDIENTE: { texto: 'Pendiente', clase: 'bg-niebla text-pino-suave' },
  VENCIDA: { texto: 'Vencida', clase: 'bg-error/10 text-error' },
}

const base = 'inline-block rounded-full px-2.5 py-1 text-[13px] font-bold whitespace-nowrap'

export function EstadoDeCredito({ estado }: { estado: EstadoCredito }) {
  return <span className={`${base} ${CREDITO[estado].clase}`}>{CREDITO[estado].texto}</span>
}

export function EstadoDeCuota({ estado }: { estado: EstadoCuota }) {
  return <span className={`${base} ${CUOTA[estado].clase}`}>{CUOTA[estado].texto}</span>
}

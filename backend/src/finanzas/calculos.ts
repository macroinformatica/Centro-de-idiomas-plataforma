// Cálculos de dinero en céntimos para evitar errores de redondeo (0.1 + 0.2 ≠ 0.3)

export const aCentimos = (valor: unknown) => Math.round(Number(valor) * 100);
export const aSoles = (centimos: number) => centimos / 100;
export const redondear = (valor: number) => Math.round(valor * 100) / 100;

export type EstadoCuota = 'PAGADA' | 'PARCIAL' | 'PENDIENTE' | 'VENCIDA';
export type EstadoCredito = 'PAGADO' | 'AL_DIA' | 'MORA';

interface CuotaBase {
  fecha: string; // "2026-10-20"
  monto: number;
}

// Reparte lo pagado entre las cuotas en orden de fecha y marca cada una.
// Misma regla que obtenerEstadoCredito de Laravel: hay mora si una cuota
// ya vencida no está cubierta por lo pagado.
export function estadoDeCuotas<T extends CuotaBase>(cuotas: T[], pagado: number, hoy: string) {
  let disponible = aCentimos(pagado);
  let hayMora = false;

  const resultado = [...cuotas]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((cuota) => {
      const monto = aCentimos(cuota.monto);
      const cubierto = Math.max(0, Math.min(disponible, monto));
      disponible -= cubierto;

      let estado: EstadoCuota;
      if (cubierto >= monto) estado = 'PAGADA';
      else if (cuota.fecha < hoy) estado = 'VENCIDA';
      else if (cubierto > 0) estado = 'PARCIAL';
      else estado = 'PENDIENTE';

      if (estado === 'VENCIDA') hayMora = true;
      return { ...cuota, pagado: aSoles(cubierto), estado };
    });

  return { cuotas: resultado, hayMora };
}

export function estadoDeCredito(saldo: number, hayMora: boolean): EstadoCredito {
  if (aCentimos(saldo) <= 0) return 'PAGADO';
  return hayMora ? 'MORA' : 'AL_DIA';
}

// Precio, descuento y total de un concepto (como calcularTotal() de la vista Laravel)
export function calcularConcepto(precio: number, cantidad: number, porcenDescuento: number) {
  const bruto = aCentimos(precio) * cantidad;
  const descontado = Math.round((bruto * porcenDescuento) / 100);
  return {
    valorUnidad: aSoles(aCentimos(precio)),
    valorDescontado: aSoles(descontado),
    valorTotal: aSoles(bruto - descontado),
  };
}

// IGV incluido en un monto (18 %), como en Laravel: total - total / 1.18
export function igvIncluido(total: number) {
  return redondear(total - total / 1.18);
}

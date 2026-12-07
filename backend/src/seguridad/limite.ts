import { HttpException, HttpStatus } from '@nestjs/common';

// Límite simple de pedidos por IP (en memoria), para frenar a quien prueba claves en masa.
// Ej.: new Limite(30, 15) → máximo 30 pedidos cada 15 minutos por IP.
export class Limite {
  private readonly pedidos = new Map<string, number[]>();

  constructor(
    private readonly maximo: number,
    private readonly minutos: number,
  ) {}

  revisar(ip: string | undefined, mensaje = 'Demasiados intentos desde tu conexión. Espera unos minutos.') {
    const clave = ip ?? 'desconocida';
    const ahora = Date.now();
    const ventana = this.minutos * 60_000;
    const recientes = (this.pedidos.get(clave) ?? []).filter((t) => ahora - t < ventana);
    if (recientes.length >= this.maximo) throw new HttpException(mensaje, HttpStatus.TOO_MANY_REQUESTS);
    recientes.push(ahora);
    this.pedidos.set(clave, recientes);
    // limpieza ocasional para que el mapa no crezca sin fin
    if (this.pedidos.size > 5000) {
      for (const [k, v] of this.pedidos) if (!v.some((t) => ahora - t < ventana)) this.pedidos.delete(k);
    }
  }
}

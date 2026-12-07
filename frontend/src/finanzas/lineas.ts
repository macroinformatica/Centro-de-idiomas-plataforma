import { aCentimos, aSoles } from '../lib/dinero'
import type { Catalogos } from './tipos'

export interface Linea {
  idProducto: number
  cantidad: number
  porcenDescuento: number
}

// Calcula descuento y total de una línea (igual que calcularTotal() de Laravel)
export function calcularLinea(precio: number, linea: Linea) {
  const bruto = aCentimos(precio) * linea.cantidad
  const descontado = Math.round((bruto * linea.porcenDescuento) / 100)
  return { descontado: aSoles(descontado), total: aSoles(bruto - descontado) }
}

export function totalDeLineas(lineas: Linea[], catalogos: Catalogos) {
  return aSoles(
    lineas.reduce((suma, l) => {
      const precio = catalogos.productos.find((p) => p.idProducto === l.idProducto)?.precio ?? 0
      return suma + aCentimos(calcularLinea(precio, l).total)
    }, 0),
  )
}

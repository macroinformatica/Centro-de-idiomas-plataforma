// Filas del editor de rúbrica (los puntajes se escriben como texto hasta guardar)

export interface FilaCriterio {
  clave: number
  nombre: string
  puntaje: string
}

let siguiente = 1000
export const nuevaClave = () => ++siguiente

export const sumaRubrica = (filas: FilaCriterio[]) => Math.round(filas.reduce((s, f) => s + (Number(f.puntaje) || 0), 0) * 10) / 10

import type { Cargo, Usuario } from './auth'

// Cargos del personal y qué partes del sistema ven (el backend también lo controla)
export const NOMBRE_CARGO: Record<Cargo, string> = {
  ADMINISTRADOR: 'Administrador',
  SECRETARIA: 'Secretaría',
  CAJA: 'Caja',
}

// Cargo de un usuario del personal (los antiguos, sin cargo, son administradores)
export const cargoDe = (u: Usuario | null | undefined): Cargo | null =>
  u?.rol === 'ADMINISTRADOR' ? (u.cargo ?? 'ADMINISTRADOR') : null

export const tieneCargo = (u: Usuario | null | undefined, ...cargos: Cargo[]) => {
  const c = cargoDe(u)
  return c !== null && cargos.includes(c)
}

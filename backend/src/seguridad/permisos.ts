// Cargos del personal (columna users.tipUse) y qué puede hacer cada uno.
// Los tres entran como "administrativos"; el cargo limita las rutas.

export const CARGOS = ['ADMINISTRADOR', 'SECRETARIA', 'CAJA'] as const;
export type Cargo = (typeof CARGOS)[number];

export const NOMBRE_CARGO: Record<Cargo, string> = {
  ADMINISTRADOR: 'Administrador',
  SECRETARIA: 'Secretaría',
  CAJA: 'Caja',
};

// Cualquier valor antiguo o desconocido se trata como administrador (así eran todos en Laravel)
export const cargoDe = (tipUse: string | null | undefined): Cargo =>
  (CARGOS as readonly string[]).includes(tipUse ?? '') ? (tipUse as Cargo) : 'ADMINISTRADOR';

// Rutas siempre permitidas al personal (perfil, panel, quién soy)
const COMUNES = [/^GET \/panel$/, /^(GET|PATCH) \/perfil$/, /^POST \/perfil\/clave$/, /^GET \/auth\/perfil$/, /^GET \/ajustes\/publico$/];

// Caja: cobrar y ver la plata; no toca notas, grupos ni configuración
const CAJA = [
  /^GET \/estudiantes$/,
  /^GET \/estudiantes\/:id$/,
  /^GET \/estudiantes\/:id\/ficha$/,
  /^GET \/matriculas\/:id\/finanzas$/,
  /^GET \/finanzas\/catalogos$/,
  /^POST \/matriculas\/:id\/pagos-contado$/,
  /^POST \/matriculas\/:id\/creditos$/,
  /^GET \/creditos\/:id$/,
  /^POST \/creditos\/:id\/pagos$/,
  /^POST \/creditos\/:id\/observaciones$/,
  /^(PATCH|DELETE) \/observaciones\/:id$/,
  /^POST \/creditos\/:id\/recordatorio$/,
  /^GET \/cobranza$/,
  /^GET \/caja(\/excel)?$/,
  /^GET \/pagos\/:id\/comprobante\.pdf$/,
];

// Secretaría: todo lo académico y los cobros, menos usuarios, configuración, historial y anular pagos
const SECRETARIA_PROHIBIDO = [
  /^\w+ \/usuarios/,
  /^\w+ \/series/,
  /^\w+ \/actividad/,
  /^(POST|PUT|PATCH|DELETE) \/(ajustes|productos|formas-pago|tipos-descuento)/,
  /^GET \/ajustes$/,
  /^POST \/pagos\/:id\/anular$/,
];

// accion = "MÉTODO /ruta" (sin /api), ej. "POST /pagos/:id/anular"
export function puede(cargo: Cargo, accion: string) {
  if (cargo === 'ADMINISTRADOR') return true;
  if (COMUNES.some((r) => r.test(accion))) return true;
  if (cargo === 'CAJA') return CAJA.some((r) => r.test(accion));
  return !SECRETARIA_PROHIBIDO.some((r) => r.test(accion));
}

// Utilidades de fecha en hora de Lima (como Carbon::now('America/Lima') en Laravel)

const formatoLima = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

// "2026-10-20 17:51:03" en Lima
function limaTexto() {
  return formatoLima.format(new Date());
}

// "2026-10-20"
export function hoyEnLima() {
  return limaTexto().slice(0, 10);
}

// Fecha y hora de Lima para columnas DATETIME (se guarda tal cual)
export function ahoraEnLima() {
  return new Date(`${limaTexto().replace(' ', 'T')}Z`);
}

// "2026-10-20T17:51:03-05:00" (para SUNAT)
export function ahoraIsoLima() {
  return `${limaTexto().replace(' ', 'T')}-05:00`;
}

// "2026-10-20" → fecha para columnas DATE
export function aFecha(texto: string) {
  return new Date(`${texto.slice(0, 10)}T00:00:00Z`);
}

// fecha de una columna DATE → "2026-10-20"
export function aTexto(fecha: Date) {
  return fecha.toISOString().slice(0, 10);
}

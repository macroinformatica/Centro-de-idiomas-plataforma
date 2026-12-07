import { createHmac, timingSafeEqual } from 'node:crypto';

// Código de verificación de constancias y certificados, sin tabla nueva:
// "CE-21-20261022-7K3QX9MZ2A" = tipo, matrícula, fecha de emisión y una firma.
// La firma se calcula con JWT_SECRET, así que nadie puede inventar un código válido.

export type TipoDocumento = 'CE' | 'CT'; // CE = certificado, CT = constancia

export const NOMBRE_DOCUMENTO: Record<TipoDocumento, string> = {
  CE: 'Certificado de estudios',
  CT: 'Constancia de estudios',
};

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para que se pueda dictar

function firmar(contenido: string) {
  const secreto = process.env.JWT_SECRET;
  if (!secreto) throw new Error('Falta JWT_SECRET en el .env');
  const hash = createHmac('sha256', secreto).update(`doc:${contenido}`).digest();
  return Array.from(hash.subarray(0, 10), (b) => ALFABETO[b % ALFABETO.length]).join('');
}

export function crearCodigo(tipo: TipoDocumento, idMatricula: number, fecha: string) {
  const contenido = `${tipo}-${idMatricula}-${fecha.replaceAll('-', '')}`;
  return `${contenido}-${firmar(contenido)}`;
}

export function leerCodigo(codigo: string) {
  const m = /^(CE|CT)-(\d{1,9})-(\d{8})-([A-Z0-9]{10})$/.exec(codigo.trim().toUpperCase());
  if (!m) return null;
  const [, tipo, id, fecha, firma] = m;
  const esperada = firmar(`${tipo}-${id}-${fecha}`);
  if (!timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return null;
  return {
    tipo: tipo as TipoDocumento,
    idMatricula: Number(id),
    fecha: `${fecha.slice(0, 4)}-${fecha.slice(4, 6)}-${fecha.slice(6, 8)}`,
  };
}

// Dirección de la página pública de verificación (APP_URL = dirección del sistema, ej. https://sistema.tucentro.com)
export const urlVerificacion = (codigo: string) =>
  `${(process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, '')}/verificar/${codigo}`;

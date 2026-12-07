import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CARPETA_EMPRESA } from '../configuracion/ajustes.service.js';

// Piezas comunes de los PDF (pdfkit dibuja en puntos: 72 pt = 1 pulgada)

export const PINO = '#17423a';
export const VERDE = '#1e9e6a';
export const SUAVE = '#4f6b64';
export const BORDE = '#d5e5dd';
export const MENTA = '#e6f6ef';

export interface Empresa {
  nombre: string;
  direccion: string;
  telefono: string;
  ruc: string;
  correo: string | null;
  logo: string | null;
}

export type Doc = PDFKit.PDFDocument;

export function nuevoDocumento(opciones: PDFKit.PDFDocumentOptions) {
  return new PDFDocument({ bufferPages: true, ...(opciones.margins ? {} : { margin: 50 }), ...opciones });
}

// Junta lo que escribe pdfkit en un Buffer
export function aBuffer(doc: Doc) {
  return new Promise<Buffer>((resolve, reject) => {
    const partes: Buffer[] = [];
    doc.on('data', (p: Buffer) => partes.push(p));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);
    doc.end();
  });
}

// Logo de Ajustes (pdfkit solo lee JPG y PNG); si no hay o no se puede leer, null
export function logoEmpresa(e: Empresa) {
  if (!e.logo || !/\.(jpe?g|png)$/i.test(e.logo)) return null;
  const ruta = join(CARPETA_EMPRESA, e.logo);
  if (!existsSync(ruta)) return null;
  try {
    return readFileSync(ruta);
  } catch {
    return null;
  }
}

export async function qrPng(texto: string, ancho = 240) {
  return QRCode.toBuffer(texto, { margin: 1, width: ancho, errorCorrectionLevel: 'M', color: { dark: PINO, light: '#ffffff' } });
}

// Encabezado con logo y datos de la empresa (documentos A4)
// reservaDerecha: espacio libre a la derecha (para el recuadro RUC/número del comprobante)
export function encabezado(doc: Doc, e: Empresa, reservaDerecha = 0) {
  const izquierda = doc.page.margins.left;
  const anchoTotal = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const ancho = anchoTotal - reservaDerecha;
  const arriba = doc.page.margins.top;
  const logo = logoEmpresa(e);
  let x = izquierda;
  if (logo) {
    try {
      doc.image(logo, izquierda, arriba, { fit: [56, 56] });
      x = izquierda + 68;
    } catch {
      /* logo dañado: se omite */
    }
  }
  doc.fillColor(PINO).font('Helvetica-Bold').fontSize(15).text(e.nombre, x, arriba + 4, { width: ancho - (x - izquierda) });
  doc
    .fillColor(SUAVE)
    .font('Helvetica')
    .fontSize(9)
    .text([e.direccion, e.telefono && `Tel. ${e.telefono}`, e.correo].filter(Boolean).join('  ·  '), x, doc.y + 2, {
      width: ancho - (x - izquierda),
    });
  if (e.ruc) doc.text(`RUC ${e.ruc}`, x, doc.y + 1);
  const fin = Math.max(doc.y, arriba + 56) + 12;
  doc.moveTo(izquierda, fin).lineTo(izquierda + anchoTotal, fin).lineWidth(1.5).strokeColor(VERDE).stroke();
  doc.y = fin + 18;
  doc.x = izquierda;
}

// Línea de firma centrada en x
export function firma(doc: Doc, centroX: number, y: number, cargo: string, nombre?: string) {
  doc.moveTo(centroX - 95, y).lineTo(centroX + 95, y).lineWidth(0.8).strokeColor(PINO).stroke();
  doc.fillColor(PINO).font('Helvetica-Bold').fontSize(10);
  if (nombre) doc.text(nombre, centroX - 120, y + 6, { width: 240, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(SUAVE)
    .text(cargo, centroX - 120, nombre ? doc.y + 1 : y + 6, { width: 240, align: 'center' });
}

// Bloque QR con el texto de verificación
export async function bloqueQr(doc: Doc, x: number, y: number, url: string, codigo: string, lado = 78) {
  doc.image(await qrPng(url), x, y, { width: lado, height: lado });
  doc
    .fillColor(SUAVE)
    .font('Helvetica')
    .fontSize(7.5)
    .text('Verifica este documento escaneando el código', x + lado + 8, y + 18, { width: 150 });
  doc.font('Helvetica-Bold').fillColor(PINO).fontSize(8).text(`Código: ${codigo}`, x + lado + 8, doc.y + 3, { width: 150 });
}

// ───────────── Formatos ─────────────

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

// "2026-10-22" → "22 de octubre de 2026"
export const fechaLarga = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
export const fechaCorta = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

const soles = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dinero = (n: number) => `S/ ${soles.format(n)}`;
export const numero2 = (n: number) => soles.format(n);

export const nombreArchivo = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

// ───────────── Monto en letras (para "SON: ...") ─────────────

const UNIDADES = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
const ESPECIALES = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
const DECENAS = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
const VEINTIS = ['VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];

function menorMil(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100);
  const r = n % 100;
  let texto = CENTENAS[c];
  let resto = '';
  if (r < 10) resto = UNIDADES[r];
  else if (r < 20) resto = ESPECIALES[r - 10];
  else if (r < 30) resto = VEINTIS[r - 20];
  else resto = DECENAS[Math.floor(r / 10)] + (r % 10 ? ` Y ${UNIDADES[r % 10]}` : '');
  texto = [texto, resto].filter(Boolean).join(' ');
  return texto;
}

export function montoEnLetras(monto: number) {
  const entero = Math.floor(monto + 1e-9);
  const centimos = Math.round((monto - entero) * 100);
  const millones = Math.floor(entero / 1_000_000);
  const miles = Math.floor((entero % 1_000_000) / 1000);
  const resto = entero % 1000;
  const partes: string[] = [];
  if (millones) partes.push(millones === 1 ? 'UN MILLÓN' : `${menorMil(millones).replace(/UNO$/, 'UN')} MILLONES`);
  if (miles) partes.push(miles === 1 ? 'MIL' : `${menorMil(miles).replace(/UNO$/, 'UN')} MIL`);
  if (resto) partes.push(menorMil(resto));
  const letras = partes.length ? partes.join(' ') : 'CERO';
  return `${letras} CON ${String(centimos).padStart(2, '0')}/100 SOLES`;
}

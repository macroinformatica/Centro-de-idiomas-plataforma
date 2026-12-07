import { aBuffer, BORDE, dinero, encabezado, fechaCorta, logoEmpresa, MENTA, montoEnLetras, nuevoDocumento, numero2, PINO, qrPng, SUAVE } from './pdf-base.js';
import type { Doc, Empresa } from './pdf-base.js';

export interface LineaComprobante {
  cantidad: number;
  descripcion: string;
  precio: number; // unitario
  descuento: number;
  importe: number;
}

export interface DatosComprobante {
  empresa: Empresa;
  tipoDoc: '01' | '03' | '07' | null; // null = recibo interno (pago sin comprobante)
  serie: string | null;
  numero: number | null;
  fechaHora: string; // "2026-10-20T17:56:50"
  cliente: { nombre: string; tipoDoc: string; nroDoc: string };
  curso: string | null;
  formaPago: string | null;
  lineas: LineaComprobante[];
  total: number;
  igv: number;
  anulado: boolean;
  relacionado: string | null; // nota de crédito: comprobante que modifica
}

const TITULO: Record<string, string> = {
  '01': 'FACTURA ELECTRÓNICA',
  '03': 'BOLETA DE VENTA ELECTRÓNICA',
  '07': 'NOTA DE CRÉDITO ELECTRÓNICA',
};
const NOMBRE_DOC_CLIENTE: Record<string, string> = { '1': 'DNI', '6': 'RUC', '4': 'CE', '7': 'Pasaporte', '-': 'Doc.' };

const titulo = (d: DatosComprobante) => (d.tipoDoc ? TITULO[d.tipoDoc] : 'RECIBO DE PAGO');
const numeroDoc = (d: DatosComprobante) => (d.serie ? `${d.serie}-${String(d.numero ?? 0).padStart(8, '0')}` : null);
const fechaHoraTexto = (iso: string) => `${fechaCorta(iso)} ${iso.slice(11, 16)}`;

// Texto del QR que pide SUNAT en la representación impresa
function textoQrSunat(d: DatosComprobante) {
  return [
    d.empresa.ruc,
    d.tipoDoc,
    d.serie,
    d.numero,
    d.igv.toFixed(2),
    d.total.toFixed(2),
    d.fechaHora.slice(0, 10),
    d.cliente.tipoDoc === '-' ? '0' : d.cliente.tipoDoc,
    d.cliente.nroDoc,
    '',
  ].join('|');
}

function selloAnulado(doc: Doc) {
  doc.save();
  doc.rotate(-30, { origin: [doc.page.width / 2, doc.page.height / 2] });
  doc
    .font('Helvetica-Bold')
    .fontSize(doc.page.width > 300 ? 90 : 42)
    .fillColor('#c8463d')
    .opacity(0.18)
    .text('ANULADO', 0, doc.page.height / 2 - 40, { width: doc.page.width, align: 'center', lineBreak: false });
  doc.restore();
  doc.opacity(1);
}

// ───────────── A4 ─────────────

export async function pdfComprobanteA4(d: DatosComprobante) {
  const doc = nuevoDocumento({ size: 'A4', info: { Title: `${titulo(d)} ${numeroDoc(d) ?? ''}` } });
  encabezado(doc, d.empresa, 205);
  const x0 = doc.page.margins.left;
  const ancho = doc.page.width - x0 - doc.page.margins.right;

  // Recuadro del documento
  const yCaja = doc.page.margins.top - 4;
  const anchoCaja = 190;
  doc.roundedRect(x0 + ancho - anchoCaja, yCaja, anchoCaja, 64, 6).lineWidth(1.2).strokeColor(PINO).stroke();
  if (d.empresa.ruc) {
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(PINO).text(`RUC ${d.empresa.ruc}`, x0 + ancho - anchoCaja, yCaja + 8, { width: anchoCaja, align: 'center' });
  }
  doc.fontSize(9).text(titulo(d), x0 + ancho - anchoCaja + 6, doc.y + 3, { width: anchoCaja - 12, align: 'center' });
  doc.fontSize(11).text(numeroDoc(d) ?? 'Sin número', x0 + ancho - anchoCaja, doc.y + 3, { width: anchoCaja, align: 'center' });

  // Cliente
  let y = doc.y > yCaja + 70 ? doc.y : yCaja + 92;
  y = Math.max(y, 150);
  doc.roundedRect(x0, y, ancho, 58, 6).fill(MENTA);
  const etiqueta = (t: string, v: string, x: number, yy: number, w: number) => {
    doc.font('Helvetica').fontSize(8).fillColor(SUAVE).text(t, x, yy, { width: w });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(PINO).text(v, x, yy + 10, { width: w, height: 13, ellipsis: true, lineBreak: false });
  };
  etiqueta('CLIENTE', d.cliente.nombre, x0 + 12, y + 8, ancho * 0.55);
  etiqueta(NOMBRE_DOC_CLIENTE[d.cliente.tipoDoc] ?? 'DOCUMENTO', d.cliente.nroDoc, x0 + ancho * 0.6, y + 8, ancho * 0.18);
  etiqueta('FECHA', fechaHoraTexto(d.fechaHora), x0 + ancho * 0.8, y + 8, ancho * 0.2 - 10);
  etiqueta('CURSO', d.curso ?? '—', x0 + 12, y + 32, ancho * 0.55);
  etiqueta('FORMA DE PAGO', d.formaPago ?? '—', x0 + ancho * 0.6, y + 32, ancho * 0.38);
  if (d.relacionado) etiqueta('MODIFICA A', d.relacionado, x0 + ancho * 0.8, y + 32, ancho * 0.2 - 10);
  y += 74;

  // Detalle
  const cols = [
    { t: 'CANT.', w: 44, a: 'center' as const },
    { t: 'DESCRIPCIÓN', w: ancho - 44 - 80 - 70 - 85, a: 'left' as const },
    { t: 'P. UNIT.', w: 80, a: 'right' as const },
    { t: 'DSCTO.', w: 70, a: 'right' as const },
    { t: 'IMPORTE', w: 85, a: 'right' as const },
  ];
  doc.rect(x0, y, ancho, 22).fill(PINO);
  let x = x0;
  for (const c of cols) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#ffffff').text(c.t, x + 6, y + 7, { width: c.w - 12, align: c.a });
    x += c.w;
  }
  y += 22;
  for (const l of d.lineas) {
    const alto = Math.max(22, doc.font('Helvetica').fontSize(9.5).heightOfString(l.descripcion, { width: cols[1].w - 12 }) + 12);
    const valores = [String(l.cantidad), l.descripcion, numero2(l.precio), l.descuento ? numero2(l.descuento) : '—', numero2(l.importe)];
    x = x0;
    cols.forEach((c, i) => {
      doc.font('Helvetica').fontSize(9.5).fillColor(PINO).text(valores[i], x + 6, y + 6, { width: c.w - 12, align: c.a });
      x += c.w;
    });
    y += alto;
    doc.moveTo(x0, y).lineTo(x0 + ancho, y).lineWidth(0.6).strokeColor(BORDE).stroke();
  }

  // Totales
  y += 10;
  const xt = x0 + ancho - 230;
  const filaTotal = (t: string, v: string, fuerte = false) => {
    doc.font(fuerte ? 'Helvetica-Bold' : 'Helvetica').fontSize(fuerte ? 12 : 9.5).fillColor(PINO);
    doc.text(t, xt, y, { width: 140, align: 'right' });
    doc.text(v, xt + 140, y, { width: 90, align: 'right' });
    y += fuerte ? 20 : 15;
  };
  if (d.tipoDoc) {
    filaTotal('Op. gravada', dinero(d.total - d.igv));
    filaTotal('IGV (18 %)', dinero(d.igv));
  }
  filaTotal('TOTAL', dinero(d.total), true);
  doc.font('Helvetica').fontSize(9).fillColor(SUAVE).text(`SON: ${montoEnLetras(d.total)}`, x0, y + 4, { width: ancho - 240 });

  // QR SUNAT o nota de recibo interno
  y += 30;
  if (d.tipoDoc) {
    doc.image(await qrPng(textoQrSunat(d)), x0, y, { width: 80 });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(SUAVE)
      .text(`Representación impresa de la ${titulo(d).toLowerCase()}.`, x0 + 92, y + 22, { width: 300 })
      .text('Consulte su validez en www.sunat.gob.pe', x0 + 92, doc.y + 2, { width: 300 });
  } else {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor(SUAVE)
      .text('Documento interno de control. No es un comprobante de pago válido para SUNAT.', x0, y, { width: ancho });
  }

  if (d.anulado) selloAnulado(doc);
  return aBuffer(doc);
}

// ───────────── Ticket de 80 mm ─────────────

const ANCHO_TICKET = 226.77; // 80 mm
const M = 10;

async function dibujarTicket(doc: Doc, d: DatosComprobante) {
  const w = ANCHO_TICKET - M * 2;
  let y = M;
  const centrado = (t: string, fuente = 'Helvetica', tam = 8, color = PINO) => {
    doc.font(fuente).fontSize(tam).fillColor(color).text(t, M, y, { width: w, align: 'center' });
    y = doc.y + 1;
  };
  const linea = () => {
    y += 3;
    doc.moveTo(M, y).lineTo(M + w, y).dash(2, { space: 2 }).lineWidth(0.6).strokeColor(SUAVE).stroke().undash();
    y += 5;
  };
  const par = (a: string, b: string, fuerte = false) => {
    doc.font(fuerte ? 'Helvetica-Bold' : 'Helvetica').fontSize(fuerte ? 10 : 8).fillColor(PINO);
    doc.text(a, M, y, { width: w * 0.6 });
    const alto = doc.y;
    doc.text(b, M + w * 0.6, y, { width: w * 0.4, align: 'right' });
    y = Math.max(alto, doc.y) + 1;
  };

  const logo = logoEmpresa(d.empresa);
  if (logo) {
    try {
      doc.image(logo, ANCHO_TICKET / 2 - 22, y, { fit: [44, 44] });
      y += 48;
    } catch {
      /* sin logo */
    }
  }
  centrado(d.empresa.nombre, 'Helvetica-Bold', 10);
  if (d.empresa.ruc) centrado(`RUC ${d.empresa.ruc}`);
  if (d.empresa.direccion) centrado(d.empresa.direccion, 'Helvetica', 7.5, SUAVE);
  if (d.empresa.telefono) centrado(`Tel. ${d.empresa.telefono}`, 'Helvetica', 7.5, SUAVE);
  linea();
  centrado(titulo(d), 'Helvetica-Bold', 9);
  if (numeroDoc(d)) centrado(numeroDoc(d)!, 'Helvetica-Bold', 10);
  linea();
  par('Fecha:', fechaHoraTexto(d.fechaHora));
  doc.font('Helvetica').fontSize(8).fillColor(PINO).text(`Cliente: ${d.cliente.nombre}`, M, y, { width: w });
  y = doc.y + 1;
  par(`${NOMBRE_DOC_CLIENTE[d.cliente.tipoDoc] ?? 'Doc.'}:`, d.cliente.nroDoc);
  if (d.formaPago) par('Forma de pago:', d.formaPago);
  if (d.relacionado) par('Modifica a:', d.relacionado);
  linea();
  for (const l of d.lineas) {
    doc.font('Helvetica').fontSize(8).fillColor(PINO).text(`${l.cantidad} x ${l.descripcion}`, M, y, { width: w });
    y = doc.y + 1;
    par(`   ${numero2(l.precio)}${l.descuento ? `  dscto. ${numero2(l.descuento)}` : ''}`, numero2(l.importe));
  }
  linea();
  if (d.tipoDoc) {
    par('Op. gravada', dinero(d.total - d.igv));
    par('IGV (18 %)', dinero(d.igv));
  }
  par('TOTAL', dinero(d.total), true);
  doc.font('Helvetica').fontSize(7).fillColor(SUAVE).text(`SON: ${montoEnLetras(d.total)}`, M, y + 2, { width: w });
  y = doc.y + 4;
  if (d.tipoDoc) {
    doc.image(await qrPng(textoQrSunat(d), 200), ANCHO_TICKET / 2 - 38, y, { width: 76 });
    y += 80;
    centrado(`Representación impresa de la ${titulo(d).toLowerCase()}.`, 'Helvetica', 6.5, SUAVE);
  } else {
    centrado('Documento interno. No válido como comprobante de pago.', 'Helvetica-Oblique', 7, SUAVE);
  }
  centrado('¡Gracias por su preferencia!', 'Helvetica-Bold', 8);
  return y + M;
}

export async function pdfComprobanteTicket(d: DatosComprobante) {
  // 1.ª pasada: medir cuánto mide; 2.ª: dibujar en una hoja de ese alto exacto
  const margenes = { top: M, left: M, right: M, bottom: 0 };
  const medida = nuevoDocumento({ size: [ANCHO_TICKET, 5000], margins: margenes });
  const alto = await dibujarTicket(medida, d);
  medida.end();

  const doc = nuevoDocumento({ size: [ANCHO_TICKET, Math.ceil(alto)], margins: margenes, info: { Title: `${titulo(d)} ${numeroDoc(d) ?? ''}` } });
  await dibujarTicket(doc, d);
  if (d.anulado) selloAnulado(doc);
  return aBuffer(doc);
}

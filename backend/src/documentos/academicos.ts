import {
  aBuffer,
  BORDE,
  bloqueQr,
  encabezado,
  fechaCorta,
  fechaLarga,
  firma,
  logoEmpresa,
  MENTA,
  nuevoDocumento,
  PINO,
  SUAVE,
  VERDE,
} from './pdf-base.js';
import type { Doc, Empresa } from './pdf-base.js';

export interface ModuloLibreta {
  nroModulo: number;
  grupo: string;
  docente: string | null;
  notas: [number | null, number | null, number | null];
  examen: number | null;
  recuperacion: number | null;
  final: number | null; // null = sin notas
  asistencia: { clases: number; presentes: number };
}

export interface DatosAlumno {
  empresa: Empresa;
  estudiante: { nomEst: string; documento: string };
  curso: string;
  fecMat: string;
  modulos: ModuloLibreta[];
  hoy: string;
}

const nota = (n: number | null) => (n === null ? '—' : Number.isInteger(n) ? String(n) : n.toFixed(1));

function datoFila(doc: Doc, etiqueta: string, valor: string, x: number, y: number, ancho: number) {
  doc.font('Helvetica').fontSize(8.5).fillColor(SUAVE).text(etiqueta.toUpperCase(), x, y, { width: ancho });
  doc.font('Helvetica-Bold').fontSize(11).fillColor(PINO).text(valor, x, doc.y + 1, { width: ancho });
}

// ───────────── Libreta de notas ─────────────

export async function pdfLibreta(d: DatosAlumno) {
  const doc = nuevoDocumento({ size: 'A4', info: { Title: `Libreta de notas - ${d.estudiante.nomEst}` } });
  encabezado(doc, d.empresa);
  const x0 = doc.page.margins.left;
  const ancho = doc.page.width - x0 - doc.page.margins.right;

  doc.font('Helvetica-Bold').fontSize(18).fillColor(PINO).text('LIBRETA DE NOTAS', x0, doc.y, { width: ancho, align: 'center' });
  doc.moveDown(0.8);

  const y = doc.y;
  datoFila(doc, 'Estudiante', d.estudiante.nomEst, x0, y, ancho * 0.6);
  datoFila(doc, 'Documento', d.estudiante.documento, x0 + ancho * 0.62, y, ancho * 0.38);
  const y2 = Math.max(doc.y, y + 30) + 8;
  datoFila(doc, 'Curso', d.curso, x0, y2, ancho * 0.6);
  datoFila(doc, 'Fecha de emisión', fechaCorta(d.hoy), x0 + ancho * 0.62, y2, ancho * 0.38);
  doc.y = Math.max(doc.y, y2 + 30) + 14;

  // Tabla
  const columnas = [
    { t: 'Mód.', w: 34, a: 'center' as const },
    { t: 'Grupo / Docente', w: 165, a: 'left' as const },
    { t: 'Nota 1', w: 40, a: 'center' as const },
    { t: 'Nota 2', w: 40, a: 'center' as const },
    { t: 'Nota 3', w: 40, a: 'center' as const },
    { t: 'Examen', w: 44, a: 'center' as const },
    { t: 'Recup.', w: 40, a: 'center' as const },
    { t: 'Asist.', w: 46, a: 'center' as const },
    { t: 'Final', w: ancho - 449, a: 'center' as const },
  ];
  const alto = 30;
  let yt = doc.y;
  const fila = (valores: string[], cabecera: boolean, fondo?: string) => {
    if (yt + alto > doc.page.height - doc.page.margins.bottom - 90) {
      doc.addPage();
      yt = doc.page.margins.top;
    }
    if (fondo) doc.rect(x0, yt, ancho, alto).fill(fondo);
    let x = x0;
    columnas.forEach((c, i) => {
      const texto = valores[i] ?? '';
      const esGrupo = i === 1 && !cabecera;
      doc
        .font(cabecera || i === columnas.length - 1 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(cabecera ? 8.5 : esGrupo ? 8.5 : 10)
        .fillColor(cabecera ? '#ffffff' : PINO);
      const [principal, secundario] = texto.split('\n');
      if (esGrupo && secundario) {
        doc.text(principal, x + 6, yt + 6, { width: c.w - 10, height: 11, ellipsis: true, lineBreak: false });
        doc.fillColor(SUAVE).fontSize(7.5).text(secundario, x + 6, yt + 17, { width: c.w - 10, height: 10, ellipsis: true, lineBreak: false });
      } else {
        doc.text(principal, x + (c.a === 'left' ? 6 : 2), yt + (alto - 10) / 2, { width: c.w - 8, align: c.a, lineBreak: false });
      }
      x += c.w;
    });
    if (!cabecera) doc.moveTo(x0, yt + alto).lineTo(x0 + ancho, yt + alto).lineWidth(0.6).strokeColor(BORDE).stroke();
    yt += alto;
  };

  fila(columnas.map((c) => c.t), true, PINO);
  d.modulos.forEach((m, i) => {
    const pct = m.asistencia.clases ? `${Math.round((m.asistencia.presentes / m.asistencia.clases) * 100)}%` : '—';
    fila(
      [
        String(m.nroModulo),
        `${m.grupo}${m.docente ? `\n${m.docente}` : ''}`,
        nota(m.notas[0]),
        nota(m.notas[1]),
        nota(m.notas[2]),
        nota(m.examen),
        nota(m.recuperacion),
        pct,
        m.final === null ? '—' : String(m.final),
      ],
      false,
      i % 2 ? '#f7faf9' : undefined,
    );
  });

  // Resumen
  const conNota = d.modulos.filter((m) => m.final !== null);
  const promedio = conNota.length ? conNota.reduce((s, m) => s + (m.final ?? 0), 0) / conNota.length : null;
  yt += 14;
  doc.roundedRect(x0, yt, ancho, 44, 6).fill(MENTA);
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(SUAVE)
    .text(`Módulos con nota: ${conNota.length} de ${d.modulos.length}`, x0 + 14, yt + 10);
  doc.text('Nota final = Nota 1, 2 y 3 (22 % c/u) + Examen (34 %). Con recuperación, se usa en lugar del examen.', x0 + 14, yt + 25, {
    width: ancho - 160,
  });
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(SUAVE)
    .text('PROMEDIO', x0 + ancho - 130, yt + 9, { width: 116, align: 'right' });
  doc
    .fontSize(18)
    .fillColor(PINO)
    .text(promedio === null ? '—' : promedio.toFixed(1), x0 + ancho - 130, yt + 20, { width: 116, align: 'right' });

  pie(doc, d.empresa, `Emitido el ${fechaLarga(d.hoy)}`);
  return aBuffer(doc);
}

// ───────────── Constancia de estudios ─────────────

export async function pdfConstancia(
  d: DatosAlumno & { moduloActual: ModuloLibreta | null },
  codigo: string,
  url: string,
  responsable: string,
) {
  const doc = nuevoDocumento({ size: 'A4', margin: 60, info: { Title: `Constancia de estudios - ${d.estudiante.nomEst}` } });
  encabezado(doc, d.empresa);
  const x0 = doc.page.margins.left;
  const ancho = doc.page.width - x0 - doc.page.margins.right;

  doc.moveDown(1.5);
  doc.font('Helvetica-Bold').fontSize(20).fillColor(PINO).text('CONSTANCIA DE ESTUDIOS', x0, doc.y, { width: ancho, align: 'center', characterSpacing: 1 });
  doc.moveDown(2);

  const parrafo = { width: ancho, align: 'justify' as const, lineGap: 5 };
  doc.font('Helvetica').fontSize(12).fillColor(PINO).text(`La Dirección de ${d.empresa.nombre} hace constar que:`, x0, doc.y, parrafo);
  doc.moveDown(1.2);
  doc.font('Helvetica-Bold').fontSize(16).text(d.estudiante.nomEst, x0, doc.y, { width: ancho, align: 'center' });
  doc.font('Helvetica').fontSize(11).fillColor(SUAVE).text(d.estudiante.documento, x0, doc.y + 2, { width: ancho, align: 'center' });
  doc.moveDown(1.4);

  const m = d.moduloActual;
  const actual = m ? `, cursando actualmente el módulo ${m.nroModulo} en el grupo ${m.grupo}` : '';
  doc
    .font('Helvetica')
    .fontSize(12)
    .fillColor(PINO)
    .text(
      `se encuentra matriculado(a) en el curso de ${d.curso} desde el ${fechaLarga(d.fecMat)}${actual}.`,
      x0,
      doc.y,
      parrafo,
    );
  doc.moveDown(1);
  doc.text('Se expide la presente a solicitud del interesado(a), para los fines que estime conveniente.', x0, doc.y, parrafo);
  doc.moveDown(1.5);
  doc.text(fechaLarga(d.hoy).replace(/^./, (c) => c.toUpperCase()) + '.', x0, doc.y, { width: ancho, align: 'right' });

  const yFirma = doc.page.height - 230;
  firma(doc, x0 + ancho / 2, yFirma, responsable, d.empresa.nombre);
  await bloqueQr(doc, x0, doc.page.height - 150, url, codigo);
  return aBuffer(doc);
}

// ───────────── Certificado ─────────────

export async function pdfCertificado(
  d: DatosAlumno & { promedio: number },
  codigo: string,
  url: string,
  responsable: string,
) {
  const doc = nuevoDocumento({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: `Certificado - ${d.estudiante.nomEst}` } });
  const W = doc.page.width;
  const H = doc.page.height;

  // Marco
  doc.rect(0, 0, W, H).fill('#ffffff');
  doc.rect(18, 18, W - 36, H - 36).lineWidth(3).strokeColor(PINO).stroke();
  doc.rect(28, 28, W - 56, H - 56).lineWidth(0.8).strokeColor(VERDE).stroke();
  doc.rect(28, 28, W - 56, 10).fill(VERDE);

  const logo = logoEmpresa(d.empresa);
  let y = 78;
  if (logo) {
    try {
      doc.image(logo, W / 2 - 36, y, { fit: [72, 72], align: 'center' });
      y += 86;
    } catch {
      /* sin logo */
    }
  }
  doc.font('Helvetica-Bold').fontSize(13).fillColor(SUAVE).text(d.empresa.nombre.toUpperCase(), 60, y, { width: W - 120, align: 'center', characterSpacing: 2 });
  doc.font('Helvetica-Bold').fontSize(46).fillColor(PINO).text('CERTIFICADO', 60, doc.y + 14, { width: W - 120, align: 'center', characterSpacing: 4 });
  doc.font('Helvetica').fontSize(13).fillColor(SUAVE).text('Otorgado a', 60, doc.y + 18, { width: W - 120, align: 'center' });
  doc.font('Helvetica-Bold').fontSize(30).fillColor(PINO).text(d.estudiante.nomEst, 60, doc.y + 12, { width: W - 120, align: 'center' });
  const yLinea = doc.y + 4;
  doc.moveTo(W / 2 - 190, yLinea).lineTo(W / 2 + 190, yLinea).lineWidth(1).strokeColor(VERDE).stroke();
  doc
    .font('Helvetica')
    .fontSize(13)
    .fillColor(PINO)
    .text(
      `por haber culminado satisfactoriamente el curso de ${d.curso}, aprobando ${d.modulos.length} ${
        d.modulos.length === 1 ? 'módulo' : 'módulos'
      } con un promedio final de ${Number.isInteger(d.promedio) ? d.promedio : d.promedio.toFixed(1)}.`,
      110,
      yLinea + 22,
      { width: W - 220, align: 'center', lineGap: 4 },
    );
  doc.text(fechaLarga(d.hoy).replace(/^./, (c) => c.toUpperCase()), 110, doc.y + 16, { width: W - 220, align: 'center' });

  firma(doc, W / 2, H - 100, responsable, d.empresa.nombre);
  await bloqueQr(doc, 60, H - 128, url, codigo, 70);
  return aBuffer(doc);
}

function pie(doc: Doc, e: Empresa, texto: string) {
  const rango = doc.bufferedPageRange();
  for (let i = rango.start; i < rango.start + rango.count; i++) {
    doc.switchToPage(i);
    const margen = doc.page.margins.bottom;
    doc.page.margins.bottom = 0; // para que el pie no cree otra página
    const y = doc.page.height - 40;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(SUAVE)
      .text(`${e.nombre} · ${texto} · Página ${i + 1} de ${rango.count}`, doc.page.margins.left, y, {
        width: doc.page.width - doc.page.margins.left - doc.page.margins.right,
        align: 'center',
        lineBreak: false,
      });
    doc.page.margins.bottom = margen;
  }
}

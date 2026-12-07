import ExcelJS from 'exceljs';
import type { CobranzaService } from './cobranza.service.js';

type Caja = Awaited<ReturnType<CobranzaService['caja']>>;

const VERDE = 'FF1E9E6A';
const fecha = (f: string) => f.split('-').reverse().join('/');
const SOLES = '"S/ "#,##0.00';

// Excel del cierre de caja: resumen por forma de pago y el detalle de cada cobro
export async function crearExcelCaja(d: Caja, empresa: string) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Caja');
  hoja.columns = [
    { width: 12 },
    { width: 34 },
    { width: 13 },
    { width: 24 },
    { width: 34 },
    { width: 18 },
    { width: 22 },
    { width: 14 },
    { width: 11 },
  ];

  hoja.addRow([empresa]).font = { size: 16, bold: true };
  hoja.addRow([`Cierre de caja: ${d.desde === d.hasta ? fecha(d.desde) : `del ${fecha(d.desde)} al ${fecha(d.hasta)}`}`]).font = {
    size: 12,
    bold: true,
  };
  hoja.addRow([]);

  const titulo = (celdas: string[]) => {
    const fila = hoja.addRow(celdas);
    fila.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERDE } };
    });
  };

  titulo(['Forma de pago', '', 'Cobros', 'Total']);
  for (const f of d.porFormaPago) {
    const fila = hoja.addRow([f.nombre, '', f.cantidad, f.total]);
    fila.getCell(4).numFmt = SOLES;
  }
  const total = hoja.addRow(['TOTAL COBRADO', '', d.cantidad, d.total]);
  total.font = { bold: true };
  total.getCell(4).numFmt = SOLES;
  if (d.anulados.cantidad) {
    const an = hoja.addRow(['Anulados (no suman)', '', d.anulados.cantidad, d.anulados.total]);
    an.font = { italic: true, color: { argb: 'FF888888' } };
    an.getCell(4).numFmt = SOLES;
  }
  hoja.addRow([]);

  titulo(['Fecha', 'Estudiante', 'DNI', 'Curso', 'Concepto', 'Forma de pago', 'Comprobante', 'Monto', 'Estado']);
  for (const f of d.filas) {
    const fila = hoja.addRow([
      fecha(f.fecha),
      f.estudiante?.nomEst ?? '',
      f.estudiante?.nroDoc ?? '',
      f.curso ?? '',
      f.concepto,
      f.formaPago,
      f.comprobante ?? 'Sin comprobante',
      f.monto,
      f.anulado ? 'ANULADO' : 'OK',
    ]);
    fila.getCell(8).numFmt = SOLES;
    if (f.anulado) fila.font = { strike: true, color: { argb: 'FF888888' } };
  }

  return Buffer.from(await libro.xlsx.writeBuffer());
}

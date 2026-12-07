import ExcelJS from 'exceljs';

interface DatosAsistencia {
  empresa: string;
  grupo: { nombreGrupo: string; curso: { nomCur: string } | null; docente: { nomDoc: string } | null };
  nroModulo: number;
  desde: string;
  hasta: string;
  fechas: { idAsistencia: number; fecha: string }[];
  estudiantes: { nomEst: string; asistencias: Record<number, string> }[];
}

const VERDE = 'FF1E9E6A';
const ROJO = 'FFC8463D';
const diaMes = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const fechaCompleta = (f: string) => f.split('-').reverse().join('/');

// Arma el Excel de asistencia (igual al AsistenciaExcel de Laravel)
export async function crearExcelAsistencia(d: DatosAsistencia) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Asistencia');

  hoja.addRow([d.empresa]).font = { size: 16, bold: true };
  hoja.addRow(['Registro de asistencia']).font = { size: 12, bold: true };
  hoja.addRow([]);
  const datos: [string, string][] = [
    ['Curso:', d.grupo.curso?.nomCur ?? ''],
    ['Docente:', d.grupo.docente?.nomDoc ?? ''],
    ['Grupo / Módulo:', `${d.grupo.nombreGrupo} / ${d.nroModulo}`],
    ['Fecha inicio:', fechaCompleta(d.desde)],
    ['Fecha final:', fechaCompleta(d.hasta)],
  ];
  for (const [etiqueta, valor] of datos) {
    const fila = hoja.addRow([etiqueta, valor]);
    fila.getCell(1).font = { bold: true };
  }
  hoja.addRow([]);

  const borde: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: VERDE } },
    bottom: { style: 'thin', color: { argb: VERDE } },
    left: { style: 'thin', color: { argb: VERDE } },
    right: { style: 'thin', color: { argb: VERDE } },
  };

  const encabezado = hoja.addRow(['N°', 'Estudiante', ...d.fechas.map((f) => diaMes(f.fecha))]);
  encabezado.eachCell((celda) => {
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: VERDE } };
    celda.alignment = { horizontal: 'center' };
    celda.border = borde;
  });

  d.estudiantes.forEach((e, i) => {
    // Solo la primera letra: A = asistió, T = tardanza, F = falta
    const marcas = d.fechas.map((f) => (e.asistencias[f.idAsistencia] ?? '').charAt(0));
    const fila = hoja.addRow([i + 1, e.nomEst, ...marcas]);
    fila.eachCell({ includeEmpty: true }, (celda, columna) => {
      celda.border = borde;
      if (columna !== 2) celda.alignment = { horizontal: 'center' };
      if (columna > 2 && celda.value === 'F') celda.font = { bold: true, color: { argb: ROJO } };
    });
  });

  if (d.estudiantes.length > 0) {
    hoja.addRow([]);
    hoja.addRow(['', 'A = asistió   T = tardanza   F = falta   J = justificada']).font = { italic: true, size: 9 };
  }

  hoja.getColumn(1).width = 16;
  hoja.getColumn(2).width = 38;
  for (let c = 3; c <= d.fechas.length + 2; c++) hoja.getColumn(c).width = 7;

  return Buffer.from(await libro.xlsx.writeBuffer());
}

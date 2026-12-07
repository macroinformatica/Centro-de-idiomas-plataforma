import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { aTexto, hoyEnLima } from '../comun/fechas.js';
import { resumenModulo } from '../comun/notas.js';
import { pdfCertificado, pdfConstancia, pdfLibreta } from './academicos.js';
import type { DatosAlumno, ModuloLibreta } from './academicos.js';
import { pdfComprobanteA4, pdfComprobanteTicket } from './comprobante.js';
import type { DatosComprobante, LineaComprobante } from './comprobante.js';
import { crearCodigo, leerCodigo, NOMBRE_DOCUMENTO, urlVerificacion } from './codigos.js';
import { nombreArchivo } from './pdf-base.js';
import type { Empresa } from './pdf-base.js';

// Nota mínima para aprobar un módulo (escala 0 a 20)
export const NOTA_APROBATORIA = 11;
// Quién firma constancias y certificados
const RESPONSABLE = process.env.FIRMA_DOCUMENTOS || 'Dirección académica';

const NOMBRE_DOC: Record<string, string> = { '1': 'DNI', '6': 'RUC', '4': 'Carné de extranjería', '7': 'Pasaporte' };

export interface Archivo {
  pdf: Buffer;
  nombre: string;
}

@Injectable()
export class DocumentosService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────── Académicos ─────────────

  async libreta(idMatricula: number): Promise<Archivo> {
    const d = await this.datosAlumno(idMatricula);
    if (!d.modulos.length) throw new ConflictException('La matrícula todavía no tiene módulos asignados.');
    return { pdf: await pdfLibreta(d), nombre: `libreta-${nombreArchivo(d.estudiante.nomEst)}-${nombreArchivo(d.curso)}.pdf` };
  }

  async constancia(idMatricula: number): Promise<Archivo> {
    const d = await this.datosAlumno(idMatricula);
    const codigo = crearCodigo('CT', idMatricula, d.hoy);
    // Módulo actual: el último que ya tiene notas o asistencia; si ninguno, el primero
    const conAvance = d.modulos.filter((m) => m.final !== null || m.asistencia.clases > 0);
    const moduloActual = conAvance.at(-1) ?? d.modulos[0] ?? null;
    return {
      pdf: await pdfConstancia({ ...d, moduloActual }, codigo, urlVerificacion(codigo), RESPONSABLE),
      nombre: `constancia-${nombreArchivo(d.estudiante.nomEst)}.pdf`,
    };
  }

  // Solo si aprobó todos sus módulos
  async certificado(idMatricula: number): Promise<Archivo> {
    const d = await this.datosAlumno(idMatricula);
    const faltan = this.pendientesCertificado(d.modulos);
    if (faltan) throw new ConflictException(faltan);
    const promedio = d.modulos.reduce((s, m) => s + (m.final ?? 0), 0) / d.modulos.length;
    const codigo = crearCodigo('CE', idMatricula, d.hoy);
    return {
      pdf: await pdfCertificado({ ...d, promedio }, codigo, urlVerificacion(codigo), RESPONSABLE),
      nombre: `certificado-${nombreArchivo(d.estudiante.nomEst)}-${nombreArchivo(d.curso)}.pdf`,
    };
  }

  // Lo que le falta para el certificado (null = puede recibirlo)
  private pendientesCertificado(modulos: ModuloLibreta[]) {
    if (!modulos.length) return 'La matrícula no tiene módulos.';
    const sinNota = modulos.filter((m) => m.final === null).map((m) => m.nroModulo);
    const desaprobados = modulos.filter((m) => m.final !== null && m.final < NOTA_APROBATORIA);
    const partes: string[] = [];
    if (sinNota.length) partes.push(`sin nota ${sinNota.length === 1 ? 'el módulo' : 'los módulos'} ${sinNota.join(', ')}`);
    if (desaprobados.length)
      partes.push(`desaprobado en ${desaprobados.map((m) => `el módulo ${m.nroModulo} (${m.final})`).join(', ')}`);
    return partes.length ? `Todavía no puede recibir el certificado: ${partes.join('; ')}. Nota mínima: ${NOTA_APROBATORIA}.` : null;
  }

  // Estado para mostrar el botón de certificado habilitado o no
  async estadoDocumentos(idMatricula: number) {
    const d = await this.datosAlumno(idMatricula);
    return { modulos: d.modulos.length, certificado: this.pendientesCertificado(d.modulos) };
  }

  // Libreta pedida por el propio alumno desde un grupo suyo
  async matriculaDelAlumno(idEstudiante: number, idGrupo: number) {
    const propias = await this.prisma.matriculas.findMany({ where: { idEstudiante }, select: { idMatricula: true } });
    const modulo = await this.prisma.modulos.findFirst({
      where: { idGrupo, idMatricula: { in: propias.map((p) => p.idMatricula) } },
      select: { idMatricula: true },
    });
    if (!modulo) throw new ForbiddenException('No estás matriculado en ese grupo.');
    return modulo.idMatricula;
  }

  // Página pública /verificar/:codigo
  async verificar(codigo: string) {
    const c = leerCodigo(codigo);
    if (!c) return { valido: false as const };
    const matricula = await this.prisma.matriculas.findUnique({ where: { idMatricula: c.idMatricula } });
    if (!matricula) return { valido: false as const };
    const [estudiante, curso, ajustes] = await Promise.all([
      this.prisma.estudiantes.findUnique({ where: { idEstudiante: matricula.idEstudiante }, select: { nomEst: true, nroDoc: true } }),
      this.prisma.cursos.findUnique({ where: { idCurso: matricula.idCurso }, select: { nomCur: true } }),
      this.prisma.ajustes.findFirst(),
    ]);
    return {
      valido: true as const,
      documento: NOMBRE_DOCUMENTO[c.tipo],
      emitido: c.fecha,
      estudiante: estudiante?.nomEst ?? '',
      // solo los 3 últimos dígitos, para no exponer el documento completo
      documentoIdentidad: estudiante ? `•••••${estudiante.nroDoc.slice(-3)}` : '',
      curso: curso?.nomCur ?? '',
      institucion: ajustes?.nombre ?? '',
    };
  }

  // ───────────── Comprobantes ─────────────

  async comprobante(idPago: number, formato: 'a4' | 'ticket', idEstudiante?: number): Promise<Archivo> {
    const d = await this.datosComprobante(idPago, idEstudiante);
    const pdf = formato === 'ticket' ? await pdfComprobanteTicket(d) : await pdfComprobanteA4(d);
    const numero = d.serie ? `${d.serie}-${d.numero}` : `recibo-${idPago}`;
    return { pdf, nombre: `${numero}${formato === 'ticket' ? '-ticket' : ''}.pdf` };
  }

  private async datosComprobante(idPago: number, idEstudiante?: number): Promise<DatosComprobante> {
    const pago = await this.prisma.pagos.findUnique({ where: { idPago } });
    if (!pago) throw new NotFoundException('El pago no existe.');
    const credito = await this.prisma.creditos.findUniqueOrThrow({ where: { idCredito: pago.idCredito } });
    const matricula = await this.prisma.matriculas.findUniqueOrThrow({ where: { idMatricula: credito.idMatricula } });
    if (idEstudiante !== undefined && matricula.idEstudiante !== idEstudiante) throw new ForbiddenException('Este pago no es tuyo.');

    const [estudiante, curso, forma, comprobantes, conceptos, empresa] = await Promise.all([
      this.prisma.estudiantes.findUniqueOrThrow({ where: { idEstudiante: matricula.idEstudiante } }),
      this.prisma.cursos.findUnique({ where: { idCurso: matricula.idCurso }, select: { nomCur: true } }),
      this.prisma.formas_pago.findUnique({ where: { idFormaPago: pago.idFormaPago } }),
      this.prisma.comprobantes.findMany({ where: { idPago } }),
      this.prisma.concepto_creditos.findMany({ where: { idCredito: credito.idCredito } }),
      this.empresa(),
    ]);
    const productos = await this.prisma.productos.findMany({
      where: { idProducto: { in: conceptos.map((c) => c.idProducto) } },
      select: { idProducto: true, nombreProducto: true },
    });
    const nombre = (id: number) => productos.find((p) => p.idProducto === id)?.nombreProducto ?? 'Producto';

    const comp = comprobantes.find((c) => c.tipoDoc === '01' || c.tipoDoc === '03') ?? null;
    const total = Number(pago.valorPago);

    // Pago al contado: los productos; pago de cuota: una sola línea con el monto pagado
    const lineas: LineaComprobante[] =
      credito.periodoCuotas === 'NINGUNO'
        ? conceptos.map((c) => ({
            cantidad: c.cantidad,
            descripcion: nombre(c.idProducto),
            precio: Number(c.valorUnidad),
            descuento: Number(c.valorDescontado),
            importe: Number(c.valorTotal),
          }))
        : [
            {
              cantidad: 1,
              descripcion: `Pago de cuota: ${conceptos.map((c) => nombre(c.idProducto)).join(', ')}`,
              precio: total,
              descuento: 0,
              importe: total,
            },
          ];

    return {
      empresa,
      tipoDoc: (comp?.tipoDoc as '01' | '03' | undefined) ?? null,
      serie: comp?.serieComprobante ?? null,
      numero: comp?.numComprobante ?? null,
      fechaHora: (comp?.fechaHora ?? pago.fechaPago).toISOString().slice(0, 19),
      cliente: { nombre: estudiante.nomEst, tipoDoc: estudiante.tipoDoc, nroDoc: estudiante.nroDoc },
      curso: curso?.nomCur ?? null,
      formaPago: forma?.nombreFP ?? null,
      lineas,
      total,
      // IGV incluido en el precio, igual que al emitir
      igv: comp?.igv !== null && comp?.igv !== undefined ? Number(comp.igv) : Math.round((total - total / 1.18) * 100) / 100,
      anulado: pago.estado !== 1,
      relacionado: null,
    };
  }

  // ───────────── Datos ─────────────

  private async empresa(): Promise<Empresa> {
    const a = await this.prisma.ajustes.findFirst();
    return {
      nombre: a?.nombre ?? 'Centro de Idiomas',
      direccion: a?.direccion ?? '',
      telefono: a?.telefono ?? '',
      ruc: a?.ruc ?? '',
      correo: a?.correo ?? null,
      logo: a?.logo ?? null,
    };
  }

  private async datosAlumno(idMatricula: number): Promise<DatosAlumno> {
    const matricula = await this.prisma.matriculas.findUnique({ where: { idMatricula } });
    if (!matricula) throw new NotFoundException('La matrícula no existe.');
    const [estudiante, curso, modulos, empresa] = await Promise.all([
      this.prisma.estudiantes.findUniqueOrThrow({
        where: { idEstudiante: matricula.idEstudiante },
        select: { idEstudiante: true, nomEst: true, tipoDoc: true, nroDoc: true },
      }),
      this.prisma.cursos.findUniqueOrThrow({ where: { idCurso: matricula.idCurso }, select: { nomCur: true } }),
      this.prisma.modulos.findMany({ where: { idMatricula }, orderBy: { nroModulo: 'asc' } }),
      this.empresa(),
    ]);
    const grupos = await this.prisma.grupos.findMany({
      where: { idGrupo: { in: modulos.map((m) => m.idGrupo) } },
      select: { idGrupo: true, nombreGrupo: true, idDocente: true },
    });
    const [docentes, asistencias] = await Promise.all([
      this.prisma.docentes.findMany({ where: { idDocente: { in: grupos.map((g) => g.idDocente) } }, select: { idDocente: true, nomDoc: true } }),
      this.prisma.asistencias.findMany({
        where: { OR: modulos.map((m) => ({ idGrupo: m.idGrupo, nroModulo: m.nroModulo })) },
        select: { idAsistencia: true, idGrupo: true, nroModulo: true },
      }),
    ]);
    const marcas = await this.prisma.detalle_asistencias.findMany({
      where: { idEstudiante: estudiante.idEstudiante, idAsistencia: { in: asistencias.map((a) => a.idAsistencia) } },
      select: { idAsistencia: true, estado: true },
    });

    return {
      empresa,
      estudiante: {
        nomEst: estudiante.nomEst,
        documento: `${NOMBRE_DOC[estudiante.tipoDoc] ?? 'Documento'} ${estudiante.nroDoc}`,
      },
      curso: curso.nomCur,
      fecMat: aTexto(matricula.fecMat),
      hoy: hoyEnLima(),
      modulos: modulos.map((m) => {
        const r = resumenModulo(m);
        const g = grupos.find((x) => x.idGrupo === m.idGrupo);
        const clases = asistencias.filter((a) => a.idGrupo === m.idGrupo && a.nroModulo === m.nroModulo).map((a) => a.idAsistencia);
        const propias = marcas.filter((x) => clases.includes(x.idAsistencia));
        return {
          nroModulo: m.nroModulo,
          grupo: g?.nombreGrupo ?? '—',
          docente: docentes.find((x) => x.idDocente === g?.idDocente)?.nomDoc ?? null,
          notas: [r.nota1 ? r.promedio1 : null, r.nota2 ? r.promedio2 : null, r.nota3 ? r.promedio3 : null],
          examen: r.examen,
          recuperacion: r.recuperacion,
          final: r.tieneNotas ? (r.final2 ?? r.final) : null,
          // Asistió, llegó tarde o justificó: cuenta como presente
          asistencia: { clases: clases.length, presentes: propias.filter((x) => x.estado && x.estado !== 'FALTA').length },
        };
      }),
    };
  }
}

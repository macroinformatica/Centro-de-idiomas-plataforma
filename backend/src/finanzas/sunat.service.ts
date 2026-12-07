import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';
import { ahoraIsoLima } from '../comun/fechas.js';
import { igvIncluido, redondear } from './calculos.js';

// Archivos que devuelve SUNAT: backend/uploads/sunat/CDR y /XML
const CARPETA_SUNAT = join(process.cwd(), 'uploads', 'sunat');

export interface LineaComprobante {
  idProducto: number;
  descripcion: string;
  cantidad: number;
  valorUnidad: number;
  valorDescontado: number;
}

export interface RespuestaSunat {
  descripcion: string;
  cdr: string; // ruta relativa: CDR/20610638911-B001-1.zip
  xml: string; // ruta relativa: XML/20610638911-B001-1.xml
  pdf: string | null; // enlace que entrega la API
}

interface Cliente {
  tipoDoc: string;
  nroDoc: string;
  nomEst: string;
}

// Envía boletas, facturas y notas de crédito a SUNAT a través de la API Rotux,
// con el mismo formato JSON que usaba tu Laravel (armar_json).
@Injectable()
export class SunatService {
  constructor(private readonly prisma: PrismaService) {}

  get configurado() {
    return Boolean(process.env.ROTUX_API_URL && process.env.ROTUX_API_TOKEN);
  }

  async emitirComprobante(datos: {
    tipoDoc: string;
    serie: string;
    correlativo: number;
    cliente: Cliente;
    lineas: LineaComprobante[];
    observaciones?: string;
  }) {
    const json = {
      paperFormat: 'TICKET',
      ublVersion: '2.1',
      tipoDoc: datos.tipoDoc,
      tipoOperacion: '0101',
      serie: datos.serie,
      correlativo: datos.correlativo,
      fechaEmision: ahoraIsoLima(),
      formaPago: { moneda: 'PEN', tipo: 'Contado' },
      tipoMoneda: 'PEN',
      company: await this.empresa(),
      client: this.cliente(datos.cliente),
      details: datos.lineas.map((l) => this.detalle(l)),
      observaciones: datos.observaciones ?? '',
    };
    return this.enviar('/invoices/send', json);
  }

  async emitirNotaCredito(datos: {
    serie: string;
    correlativo: number;
    tipoDocAfectado: string;
    numDocAfectado: string; // "B001-15"
    motivo: string;
    cliente: Cliente;
    lineas: LineaComprobante[];
  }) {
    const json = {
      ublVersion: '2.1',
      tipoDoc: '07',
      serie: datos.serie,
      correlativo: datos.correlativo,
      fechaEmision: ahoraIsoLima(),
      tipDocAfectado: datos.tipoDocAfectado,
      numDocfectado: datos.numDocAfectado,
      codMotivo: '01', // anulación de la operación
      desMotivo: datos.motivo,
      formaPago: { moneda: 'PEN', tipo: 'Contado' },
      tipoMoneda: 'PEN',
      company: await this.empresa(),
      client: this.cliente(datos.cliente),
      details: datos.lineas.map((l) => this.detalle(l)),
      observaciones: datos.motivo,
    };
    return this.enviar('/notes/send', json);
  }

  private async enviar(ruta: string, json: Record<string, unknown> & { serie: string; correlativo: number }) {
    if (!this.configurado) {
      throw new ServiceUnavailableException(
        'La facturación electrónica no está configurada. Agrega ROTUX_API_URL y ROTUX_API_TOKEN en backend/.env, o elige "Ninguno" como comprobante.',
      );
    }

    let respuesta: Response;
    try {
      respuesta = await fetch(`${process.env.ROTUX_API_URL}${ruta}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.ROTUX_API_TOKEN}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(json),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new BadGatewayException('No hay conexión con el servicio de facturación. Inténtalo otra vez.');
    }

    if (!respuesta.ok) {
      throw new BadGatewayException('No se pudo enviar el comprobante a SUNAT.');
    }

    const data = (await respuesta.json()) as {
      success: boolean;
      error?: { message?: string };
      cdrZip?: string;
      xml?: string;
      cdrResponse?: { description?: string };
      ruta_pdf?: string;
    };

    if (!data.success) {
      throw new BadRequestException(`SUNAT rechazó el comprobante: ${data.error?.message ?? 'sin detalle'}`);
    }

    // Guarda el CDR (zip) y el XML, igual que Storage::disk('public') en Laravel
    const empresa = json.company as { ruc: string };
    const base = `${empresa.ruc}-${json.serie}-${json.correlativo}`;
    const cdr = `CDR/${base}.zip`;
    const xml = `XML/${base}.xml`;
    await mkdir(join(CARPETA_SUNAT, 'CDR'), { recursive: true });
    await mkdir(join(CARPETA_SUNAT, 'XML'), { recursive: true });
    if (data.cdrZip) await writeFile(join(CARPETA_SUNAT, cdr), Buffer.from(data.cdrZip, 'base64'));
    if (data.xml) await writeFile(join(CARPETA_SUNAT, xml), data.xml);

    const resultado: RespuestaSunat = {
      descripcion: data.cdrResponse?.description ?? 'Aceptado',
      cdr,
      xml,
      pdf: data.ruta_pdf ?? null,
    };
    return resultado;
  }

  private async empresa() {
    const ajustes = await this.prisma.ajustes.findFirst();
    if (!ajustes) {
      throw new BadRequestException('Faltan los datos de la empresa en Ajustes (RUC, nombre y dirección).');
    }
    return {
      ruc: ajustes.ruc,
      razonSocial: ajustes.nombre,
      nombreComercial: ajustes.nombre,
      address: {
        ubigueo: '150101',
        departamento: 'LIMA',
        provincia: 'LIMA',
        distrito: 'LIMA',
        urbanizacion: '-',
        direccion: ajustes.direccion,
        codLocal: '0000',
      },
    };
  }

  private cliente(c: Cliente) {
    return { tipoDoc: c.tipoDoc, numDoc: c.nroDoc, rznSocial: c.nomEst };
  }

  // Mismo cálculo de montos que armar_json de Laravel (precios con IGV incluido)
  private detalle(l: LineaComprobante) {
    const total = l.valorUnidad * l.cantidad - l.valorDescontado;
    const igv = igvIncluido(total);
    const valorVenta = redondear(total - igv);
    return {
      tipAfeIgv: 10,
      codProducto: l.idProducto,
      unidad: 'NIU',
      descripcion: l.descripcion,
      cantidad: l.cantidad,
      mtoValorUnitario: redondear(valorVenta / l.cantidad),
      mtoValorVenta: valorVenta,
      mtoBaseIgv: valorVenta,
      porcentajeIgv: 18,
      igv,
      totalImpuestos: igv,
      mtoPrecioUnitario: redondear(l.valorUnidad - l.valorDescontado / l.cantidad),
    };
  }
}

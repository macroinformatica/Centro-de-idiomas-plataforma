import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { aFecha, aTexto, ahoraEnLima, hoyEnLima } from '../comun/fechas.js';
import {
  aCentimos,
  aSoles,
  calcularConcepto,
  estadoDeCredito,
  estadoDeCuotas,
  igvIncluido,
} from './calculos.js';
import { SunatService } from './sunat.service.js';
import type { LineaComprobante, RespuestaSunat } from './sunat.service.js';
import {
  AnularPagoDto,
  ConceptoDto,
  CreditoDto,
  ObservacionDto,
  PagoContadoDto,
  PagoCreditoDto,
} from './dto/finanzas.dto.js';

type Tx = Prisma.TransactionClient;

const NOMBRE_TIPO: Record<string, string> = {
  '00': 'Ninguno',
  '01': 'Factura',
  '03': 'Boleta',
  '07': 'Nota de crédito',
};

@Injectable()
export class FinanzasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sunat: SunatService,
  ) {}

  // ─────────────────────────── Consultas ───────────────────────────

  // Listas para los formularios (productos, descuentos, formas de pago, series)
  async catalogos(idUsuario: number) {
    const [productos, descuentos, formasPago, series] = await Promise.all([
      this.prisma.productos.findMany({ orderBy: { nombreProducto: 'asc' } }),
      this.prisma.tipos_descuento.findMany({ orderBy: { nombreTP: 'asc' } }),
      this.prisma.formas_pago.findMany({ orderBy: { nombreFP: 'asc' } }),
      // Igual que obtenerSeries de Laravel: solo las series del usuario
      this.prisma.series_doc.findMany({
        where: { users_id: idUsuario },
        orderBy: { nombre: 'asc' },
      }),
    ]);

    return {
      productos: productos.map((p) => ({ ...p, precio: Number(p.precio) })),
      descuentos,
      formasPago,
      series: series.map((s) => ({ idSerieDoc: s.idSerieDoc, idTipoDoc: s.idTipoDoc, nombre: s.nombre })),
      facturacionElectronica: this.sunat.configurado,
    };
  }

  // Información financiera de una matrícula (index_pago de Laravel)
  async resumenMatricula(idMatricula: number) {
    const matricula = await this.datosMatricula(idMatricula);
    const creditos = await this.prisma.creditos.findMany({
      where: { idMatricula },
      orderBy: { idCredito: 'desc' },
    });
    const ids = creditos.map((c) => c.idCredito);

    const [conceptos, cuotas, pagos] = await Promise.all([
      this.prisma.concepto_creditos.findMany({ where: { idCredito: { in: ids } } }),
      this.prisma.cuotas_a_pagar.findMany({ where: { idCredito: { in: ids } } }),
      this.prisma.pagos.findMany({ where: { idCredito: { in: ids } }, orderBy: { idPago: 'desc' } }),
    ]);
    const productos = await this.nombresProducto(conceptos.map((c) => c.idProducto));
    const hoy = hoyEnLima();

    const resumen = creditos.map((c) => {
      const totales = this.totales(c, pagos, cuotas, hoy);
      return {
        idCredito: c.idCredito,
        fechaCre: aTexto(c.fechaCre),
        tipo: c.periodoCuotas === 'NINGUNO' ? 'CONTADO' : 'CREDITO',
        periodoCuotas: c.periodoCuotas,
        nroCuotas: c.nroCuotas,
        conceptos: conceptos
          .filter((x) => x.idCredito === c.idCredito)
          .map((x) => productos.get(x.idProducto) ?? 'Producto'),
        ...totales,
      };
    });

    return {
      matricula,
      creditos: resumen,
      pagos: await this.listaPagos(pagos),
      totales: {
        total: aSoles(resumen.reduce((s, c) => s + aCentimos(c.valorCre), 0)),
        pagado: aSoles(resumen.reduce((s, c) => s + aCentimos(c.pagado), 0)),
        saldo: aSoles(resumen.reduce((s, c) => s + aCentimos(c.saldo), 0)),
      },
    };
  }

  // Detalle de un crédito: conceptos, cronograma, pagos y observaciones (show_pago de Laravel)
  async detalleCredito(idCredito: number) {
    const credito = await this.prisma.creditos.findUnique({ where: { idCredito } });
    if (!credito) throw new NotFoundException('El crédito no existe.');

    const [matricula, conceptos, cuotas, pagos, observaciones] = await Promise.all([
      this.datosMatricula(credito.idMatricula),
      this.prisma.concepto_creditos.findMany({ where: { idCredito } }),
      this.prisma.cuotas_a_pagar.findMany({ where: { idCredito }, orderBy: { fechAPagar: 'asc' } }),
      this.prisma.pagos.findMany({ where: { idCredito }, orderBy: { idPago: 'desc' } }),
      this.prisma.observaciones_creditos.findMany({
        where: { idCredito },
        orderBy: [{ fechaObs: 'desc' }, { idObservacion: 'desc' }],
      }),
    ]);
    const productos = await this.nombresProducto(conceptos.map((c) => c.idProducto));
    const usuarios = await this.prisma.users.findMany({
      where: { id: { in: observaciones.map((o) => o.id) } },
      select: { id: true, name: true },
    });

    const totales = this.totales(credito, pagos, cuotas, hoyEnLima());

    return {
      idCredito,
      matricula,
      fechaCre: aTexto(credito.fechaCre),
      tipo: credito.periodoCuotas === 'NINGUNO' ? 'CONTADO' : 'CREDITO',
      periodoCuotas: credito.periodoCuotas,
      nroCuotas: credito.nroCuotas,
      pagoAnticipado: Number(credito.pagoAnticipado),
      observacionesCre: credito.observacionesCre,
      ...totales,
      conceptos: conceptos.map((c) => ({
        idConceptoCredito: c.idConceptoCredito,
        producto: productos.get(c.idProducto) ?? 'Producto',
        cantidad: c.cantidad,
        valorUnidad: Number(c.valorUnidad),
        porcenDescuento: c.porcenDescuento,
        valorDescontado: Number(c.valorDescontado),
        valorTotal: Number(c.valorTotal),
      })),
      pagos: await this.listaPagos(pagos),
      observaciones: observaciones.map((o) => ({
        idObservacion: o.idObservacion,
        fechaObs: aTexto(o.fechaObs),
        detalleObs: o.detalleObs,
        usuario: usuarios.find((u) => u.id === o.id)?.name ?? null,
      })),
    };
  }

  // ─────────────────────────── Registrar ───────────────────────────

  // Pago al contado de productos (pagarProducto de Laravel):
  // crea un "crédito" de 1 cuota ya pagada, sus conceptos, el pago y el comprobante.
  async pagoAlContado(idMatricula: number, dto: PagoContadoDto, idUsuario: number) {
    const matricula = await this.datosMatricula(idMatricula);
    const lineas = await this.calcularLineas(dto.conceptos);
    const total = aSoles(lineas.reduce((s, l) => s + aCentimos(l.valorTotal), 0));
    if (aCentimos(total) <= 0) {
      throw new BadRequestException('El total a pagar debe ser mayor que cero.');
    }
    await this.validarFormaPago(dto.idFormaPago);
    const serie = await this.validarComprobante(dto.idTipoDoc, dto.idSerieDoc, idUsuario, matricula.estudiante);
    if (serie) await this.validarMontoComprobante(total);
    const hoy = hoyEnLima();

    // 1) Primero SUNAT (si corresponde); si rechaza, no se guarda nada
    const emision = serie
      ? await this.emitir(serie, async (correlativo) =>
          this.sunat.emitirComprobante({
            tipoDoc: dto.idTipoDoc,
            serie: serie.nombre,
            correlativo,
            cliente: matricula.estudiante,
            lineas,
            observaciones: dto.detallePago,
          }),
        )
      : null;

    // 2) Luego todo junto en una transacción
    return this.guardar(async (tx) => {
      const credito = await tx.creditos.create({
        data: {
          fechaCre: aFecha(hoy),
          valorCre: total,
          pagoAnticipado: total,
          fechaPrimCuota: aFecha(hoy),
          periodoCuotas: 'NINGUNO',
          nroCuotas: 1,
          idMatricula,
        },
      });
      await tx.cuotas_a_pagar.create({
        data: { fechAPagar: aFecha(hoy), montoAPagar: total, idCredito: credito.idCredito },
      });
      await tx.concepto_creditos.createMany({
        data: lineas.map((l) => ({
          idProducto: l.idProducto,
          cantidad: l.cantidad,
          porcenDescuento: l.porcenDescuento,
          valorUnidad: l.valorUnidad,
          valorDescontado: l.valorDescontado,
          valorTotal: l.valorTotal,
          idCredito: credito.idCredito,
        })),
      });
      const pago = await tx.pagos.create({
        data: {
          fechaPago: aFecha(hoy),
          fechaAsiento: aFecha(hoy),
          detallePago: dto.detallePago ?? null,
          valorPago: total,
          idFormaPago: dto.idFormaPago,
          idCredito: credito.idCredito,
        },
      });
      if (emision) {
        await this.registrarComprobante(tx, {
          idMatricula,
          idPago: pago.idPago,
          tipoDoc: dto.idTipoDoc,
          serie: serie!.nombre,
          correlativo: emision.correlativo,
          total,
          respuesta: emision.respuesta,
        });
      }
      return { idCredito: credito.idCredito, idPago: pago.idPago, total };
    });
  }

  // Crédito en cuotas (store_credito de Laravel)
  async crearCredito(idMatricula: number, dto: CreditoDto) {
    await this.datosMatricula(idMatricula);
    const lineas = await this.calcularLineas(dto.conceptos);
    const total = lineas.reduce((s, l) => s + aCentimos(l.valorTotal), 0);
    if (total <= 0) throw new BadRequestException('El total del crédito debe ser mayor que cero.');

    const anticipado = aCentimos(dto.pagoAnticipado);
    if (anticipado >= total) {
      throw new BadRequestException(
        'El pago inicial cubre todo el monto. Para eso usa "Pago al contado".',
      );
    }

    // El cronograma debe sumar exactamente el total (el pago inicial va como primera cuota)
    const sumaCuotas = dto.cuotas.reduce((s, c) => s + aCentimos(c.monto), 0);
    if (sumaCuotas !== total) {
      throw new BadRequestException(
        `Las cuotas suman S/ ${aSoles(sumaCuotas).toFixed(2)} y el total es S/ ${aSoles(total).toFixed(2)}. Ajusta el cronograma.`,
      );
    }

    const hoy = hoyEnLima();
    return this.guardar(async (tx) => {
      const credito = await tx.creditos.create({
        data: {
          fechaCre: aFecha(hoy),
          valorCre: aSoles(total),
          pagoAnticipado: aSoles(anticipado),
          fechaPrimCuota: aFecha(dto.fechaPrimCuota),
          periodoCuotas: dto.periodoCuotas,
          nroCuotas: dto.nroCuotas,
          observacionesCre: dto.observacionesCre ?? null,
          idMatricula,
        },
      });
      await tx.cuotas_a_pagar.createMany({
        data: dto.cuotas.map((c) => ({
          fechAPagar: aFecha(c.fecha),
          montoAPagar: c.monto,
          idCredito: credito.idCredito,
        })),
      });
      await tx.concepto_creditos.createMany({
        data: lineas.map((l) => ({
          idProducto: l.idProducto,
          cantidad: l.cantidad,
          porcenDescuento: l.porcenDescuento,
          valorUnidad: l.valorUnidad,
          valorDescontado: l.valorDescontado,
          valorTotal: l.valorTotal,
          idCredito: credito.idCredito,
        })),
      });
      return { idCredito: credito.idCredito, total: aSoles(total) };
    });
  }

  // Pago de un crédito (store_pago de Laravel)
  async pagarCredito(idCredito: number, dto: PagoCreditoDto, idUsuario: number) {
    const credito = await this.prisma.creditos.findUnique({ where: { idCredito } });
    if (!credito) throw new NotFoundException('El crédito no existe.');
    const matricula = await this.datosMatricula(credito.idMatricula);

    // No se puede pagar más de lo que falta (misma validación que Laravel)
    const saldo = aCentimos(credito.valorCre) - (await this.pagadoCentimos(idCredito));
    const valor = aCentimos(dto.valorPago);
    if (saldo <= 0) throw new ConflictException('Este crédito ya está pagado por completo.');
    if (valor > saldo) {
      throw new BadRequestException(`El monto supera el saldo pendiente (S/ ${aSoles(saldo).toFixed(2)}).`);
    }

    await this.validarFormaPago(dto.idFormaPago);
    const serie = await this.validarComprobante(dto.idTipoDoc, dto.idSerieDoc, idUsuario, matricula.estudiante);

    if (serie) await this.validarMontoComprobante(aSoles(valor));
    const emision = serie
      ? await this.emitir(serie, async (correlativo) =>
          this.sunat.emitirComprobante({
            tipoDoc: dto.idTipoDoc,
            serie: serie.nombre,
            correlativo,
            cliente: matricula.estudiante,
            lineas: [await this.lineaDeCuota(idCredito, aSoles(valor))],
            observaciones: dto.detallePago,
          }),
        )
      : null;

    return this.guardar(async (tx) => {
      const pago = await tx.pagos.create({
        data: {
          fechaPago: aFecha(dto.fechaPago),
          fechaAsiento: aFecha(dto.fechaAsiento ?? dto.fechaPago),
          valorPago: aSoles(valor),
          detallePago: dto.detallePago ?? null,
          idFormaPago: dto.idFormaPago,
          idCredito,
        },
      });
      if (emision) {
        await this.registrarComprobante(tx, {
          idMatricula: credito.idMatricula,
          idPago: pago.idPago,
          tipoDoc: dto.idTipoDoc,
          serie: serie!.nombre,
          correlativo: emision.correlativo,
          total: aSoles(valor),
          respuesta: emision.respuesta,
        });
      }
      return { idPago: pago.idPago };
    });
  }

  // Anular un pago (store_notacredito de Laravel).
  // Si tiene boleta o factura, se emite una nota de crédito en SUNAT.
  // Si no tiene comprobante, solo se marca como anulado.
  async anularPago(idPago: number, dto: AnularPagoDto, idUsuario: number) {
    const pago = await this.prisma.pagos.findUnique({ where: { idPago } });
    if (!pago) throw new NotFoundException('El pago no existe.');
    if (pago.estado === 0) throw new ConflictException('Este pago ya está anulado.');

    const credito = await this.prisma.creditos.findUniqueOrThrow({ where: { idCredito: pago.idCredito } });
    const matricula = await this.datosMatricula(credito.idMatricula);
    const original = await this.prisma.comprobantes.findFirst({
      where: { idPago, tipoDoc: { in: ['01', '03'] } },
    });

    let nota: { serie: string; correlativo: number; respuesta: RespuestaSunat } | null = null;
    if (original) {
      // Serie de nota de crédito del usuario que empiece con la misma letra (F… o B…)
      const letra = (original.serieComprobante ?? '').charAt(0);
      const serie = await this.prisma.series_doc.findFirst({
        where: { users_id: idUsuario, idTipoDoc: '07', nombre: { startsWith: letra } },
      });
      if (!serie?.nombre) {
        throw new BadRequestException(
          `No tienes una serie de nota de crédito que empiece con "${letra}" (por ejemplo ${letra}N01). Pídela al administrador.`,
        );
      }

      // Líneas de la nota: si fue pago al contado, los mismos productos; si fue cuota, el monto pagado
      const lineas: LineaComprobante[] =
        credito.periodoCuotas === 'NINGUNO'
          ? await this.lineasDeCredito(credito.idCredito)
          : [await this.lineaDeCuota(credito.idCredito, Number(pago.valorPago))];

      nota = await this.emitir({ nombre: serie.nombre, idTipoDoc: '07' }, (correlativo) =>
        this.sunat.emitirNotaCredito({
          serie: serie.nombre!,
          correlativo,
          tipoDocAfectado: original.tipoDoc ?? '03',
          numDocAfectado: `${original.serieComprobante}-${original.numComprobante}`,
          motivo: dto.motivo,
          cliente: matricula.estudiante,
          lineas,
        }),
      ).then((e) => ({ serie: serie.nombre!, ...e }));
    }

    const numeroNota = nota ? `${nota.serie}-${nota.correlativo}` : null;
    await this.guardar(async (tx) => {
      await tx.pagos.update({
        where: { idPago },
        data: {
          estado: 0,
          detallePago: [
            pago.detallePago,
            numeroNota ? `Anulado con nota de crédito ${numeroNota}: ${dto.motivo}` : `Anulado: ${dto.motivo}`,
          ]
            .filter(Boolean)
            .join(' | '),
        },
      });
      if (original && nota) {
        await tx.comprobantes.update({
          where: { idComprobante: original.idComprobante },
          data: { sunat_estado: '2', doc_relacionado: numeroNota },
        });
        await this.registrarComprobante(tx, {
          idMatricula: credito.idMatricula,
          idPago,
          tipoDoc: '07',
          tipoOperacion: '0000',
          serie: nota.serie,
          correlativo: nota.correlativo,
          total: Number(pago.valorPago),
          respuesta: nota.respuesta,
          docRelacionado: `${original.tipoDoc}-${original.serieComprobante}-${original.numComprobante}`,
        });
      }
    });

    return { mensaje: numeroNota ? `Pago anulado con nota de crédito ${numeroNota}.` : 'Pago anulado.' };
  }

  // ─────────────────────────── Observaciones ───────────────────────────

  async crearObservacion(idCredito: number, dto: ObservacionDto, idUsuario: number) {
    const credito = await this.prisma.creditos.findUnique({ where: { idCredito } });
    if (!credito) throw new NotFoundException('El crédito no existe.');
    return this.prisma.observaciones_creditos.create({
      data: { fechaObs: aFecha(dto.fechaObs), detalleObs: dto.detalleObs, idCredito, id: idUsuario },
    });
  }

  async actualizarObservacion(idObservacion: number, dto: ObservacionDto) {
    await this.buscarObservacion(idObservacion);
    return this.prisma.observaciones_creditos.update({
      where: { idObservacion },
      data: { fechaObs: aFecha(dto.fechaObs), detalleObs: dto.detalleObs },
    });
  }

  async eliminarObservacion(idObservacion: number) {
    await this.buscarObservacion(idObservacion);
    await this.prisma.observaciones_creditos.delete({ where: { idObservacion } });
    return { mensaje: 'Observación eliminada.' };
  }

  // ─────────────────────────── Ayudantes ───────────────────────────

  private async datosMatricula(idMatricula: number) {
    const matricula = await this.prisma.matriculas.findUnique({ where: { idMatricula } });
    if (!matricula) throw new NotFoundException('La matrícula no existe.');
    const [estudiante, curso] = await Promise.all([
      this.prisma.estudiantes.findUniqueOrThrow({
        where: { idEstudiante: matricula.idEstudiante },
        select: { idEstudiante: true, nomEst: true, nroDoc: true, tipoDoc: true, fotoEst: true },
      }),
      this.prisma.cursos.findUniqueOrThrow({
        where: { idCurso: matricula.idCurso },
        select: { idCurso: true, nomCur: true },
      }),
    ]);
    return { idMatricula, fecMat: matricula.fecMat, estudiante, curso };
  }

  private async nombresProducto(ids: number[]) {
    const productos = await this.prisma.productos.findMany({
      where: { idProducto: { in: [...new Set(ids)] } },
      select: { idProducto: true, nombreProducto: true },
    });
    return new Map(productos.map((p) => [p.idProducto, p.nombreProducto]));
  }

  // Calcula precio, descuento y total de cada producto con el precio guardado en la BD
  private async calcularLineas(conceptos: ConceptoDto[]) {
    const ids = conceptos.map((c) => c.idProducto);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Hay un producto repetido. Cambia la cantidad en lugar de agregarlo dos veces.');
    }
    const productos = await this.prisma.productos.findMany({ where: { idProducto: { in: ids } } });

    return conceptos.map((c) => {
      const producto = productos.find((p) => p.idProducto === c.idProducto);
      if (!producto) throw new BadRequestException('Uno de los productos ya no existe.');
      return {
        idProducto: c.idProducto,
        descripcion: producto.nombreProducto,
        cantidad: c.cantidad,
        porcenDescuento: c.porcenDescuento,
        ...calcularConcepto(Number(producto.precio), c.cantidad, c.porcenDescuento),
      };
    });
  }

  private async lineasDeCredito(idCredito: number): Promise<LineaComprobante[]> {
    const conceptos = await this.prisma.concepto_creditos.findMany({ where: { idCredito } });
    const nombres = await this.nombresProducto(conceptos.map((c) => c.idProducto));
    return conceptos.map((c) => ({
      idProducto: c.idProducto,
      descripcion: nombres.get(c.idProducto) ?? 'Producto',
      cantidad: c.cantidad,
      valorUnidad: Number(c.valorUnidad),
      valorDescontado: Number(c.valorDescontado),
    }));
  }

  // Línea del comprobante al pagar una cuota (como armar_jsonCredito de Laravel):
  // el primer producto del crédito, cantidad 1, por el monto pagado.
  private async lineaDeCuota(idCredito: number, monto: number): Promise<LineaComprobante> {
    const concepto = await this.prisma.concepto_creditos.findFirst({ where: { idCredito } });
    const nombre = concepto ? (await this.nombresProducto([concepto.idProducto])).get(concepto.idProducto) : null;
    return {
      idProducto: concepto?.idProducto ?? 0,
      descripcion: nombre ?? 'Pago de cuota',
      cantidad: 1,
      valorUnidad: monto,
      valorDescontado: 0,
    };
  }

  // La columna comprobantes.totalComprobante venía como DECIMAL(5,2) (máximo 999.99).
  // Se revisa ANTES de enviar a SUNAT para no emitir un comprobante que luego no se pueda guardar.
  private maximoComprobante: number | null = null;
  private async validarMontoComprobante(total: number) {
    if (this.maximoComprobante === null) {
      const filas = await this.prisma.$queryRaw<{ precision: bigint | number; escala: bigint | number }[]>`
        SELECT NUMERIC_PRECISION AS \`precision\`, NUMERIC_SCALE AS escala
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'comprobantes' AND COLUMN_NAME = 'totalComprobante'`;
      const columna = filas[0];
      this.maximoComprobante = columna
        ? 10 ** (Number(columna.precision) - Number(columna.escala)) - 10 ** -Number(columna.escala)
        : Number.MAX_SAFE_INTEGER;
    }
    if (total > this.maximoComprobante) {
      throw new BadRequestException(
        `La tabla comprobantes solo acepta montos hasta S/ ${this.maximoComprobante.toFixed(2)}. Ejecuta el comando de ampliación de la guía y reinicia el backend.`,
      );
    }
  }

  // Solo cuentan los pagos activos (en Laravel también sumaba los anulados)
  private async pagadoCentimos(idCredito: number) {
    const r = await this.prisma.pagos.aggregate({
      where: { idCredito, estado: 1 },
      _sum: { valorPago: true },
    });
    return aCentimos(r._sum.valorPago ?? 0);
  }

  private totales(
    credito: { idCredito: number; valorCre: Prisma.Decimal },
    pagos: { idCredito: number; estado: number; valorPago: Prisma.Decimal }[],
    cuotas: { idCuotaAPagar: number; idCredito: number; fechAPagar: Date; montoAPagar: Prisma.Decimal }[],
    hoy: string,
  ) {
    const valorCre = Number(credito.valorCre);
    const pagado = aSoles(
      pagos
        .filter((p) => p.idCredito === credito.idCredito && p.estado === 1)
        .reduce((s, p) => s + aCentimos(p.valorPago), 0),
    );
    const saldo = aSoles(aCentimos(valorCre) - aCentimos(pagado));
    const { cuotas: cronograma, hayMora } = estadoDeCuotas(
      cuotas
        .filter((c) => c.idCredito === credito.idCredito)
        .map((c) => ({ idCuotaAPagar: c.idCuotaAPagar, fecha: aTexto(c.fechAPagar), monto: Number(c.montoAPagar) })),
      pagado,
      hoy,
    );
    const proxima = cronograma.find((c) => c.estado !== 'PAGADA') ?? null;

    return {
      valorCre,
      pagado,
      saldo,
      estado: estadoDeCredito(saldo, hayMora),
      cuotas: cronograma,
      proximaCuota: proxima ? { fecha: proxima.fecha, falta: aSoles(aCentimos(proxima.monto) - aCentimos(proxima.pagado)) } : null,
    };
  }

  private async listaPagos(
    pagos: {
      idPago: number;
      fechaPago: Date;
      fechaAsiento: Date;
      detallePago: string | null;
      valorPago: Prisma.Decimal;
      estado: number;
      idFormaPago: number;
      idCredito: number;
    }[],
  ) {
    const ids = pagos.map((p) => p.idPago);
    const [comprobantes, formas] = await Promise.all([
      this.prisma.comprobantes.findMany({ where: { idPago: { in: ids } } }),
      this.prisma.formas_pago.findMany(),
    ]);

    return pagos.map((p) => {
      const propios = comprobantes.filter((c) => c.idPago === p.idPago);
      const principal = propios.find((c) => c.tipoDoc !== '07');
      const nota = propios.find((c) => c.tipoDoc === '07');
      const resumen = (c: (typeof comprobantes)[number] | undefined) =>
        c
          ? {
              tipo: NOMBRE_TIPO[c.tipoDoc ?? ''] ?? c.tipoDoc,
              numero: `${c.serieComprobante}-${c.numComprobante}`,
              pdf: c.sunat_pdf,
              xml: c.sunat_xml,
              cdr: c.sunat_cdr,
              descripcion: c.sunat_descripcion,
            }
          : null;
      return {
        idPago: p.idPago,
        idCredito: p.idCredito,
        fechaPago: aTexto(p.fechaPago),
        fechaAsiento: aTexto(p.fechaAsiento),
        detallePago: p.detallePago,
        valorPago: Number(p.valorPago),
        anulado: p.estado === 0,
        formaPago: formas.find((f) => f.idFormaPago === p.idFormaPago)?.nombreFP ?? null,
        comprobante: resumen(principal),
        notaCredito: resumen(nota),
      };
    });
  }

  private async validarFormaPago(idFormaPago: number) {
    const forma = await this.prisma.formas_pago.findUnique({ where: { idFormaPago } });
    if (!forma) throw new BadRequestException('Elige una forma de pago válida.');
  }

  // Revisa el tipo de comprobante y la serie. Devuelve la serie o null si es "Ninguno".
  private async validarComprobante(
    tipoDoc: string,
    idSerieDoc: number | undefined,
    idUsuario: number,
    estudiante: { tipoDoc: string },
  ) {
    if (tipoDoc === '00') return null;
    if (tipoDoc === '01' && estudiante.tipoDoc !== '6') {
      throw new BadRequestException('Para emitir factura, el estudiante debe estar registrado con RUC. Usa boleta.');
    }
    if (!idSerieDoc) throw new BadRequestException('Elige la serie del comprobante.');
    const serie = await this.prisma.series_doc.findUnique({ where: { idSerieDoc } });
    if (!serie || serie.idTipoDoc !== tipoDoc || !serie.nombre) {
      throw new BadRequestException('La serie no corresponde al tipo de comprobante.');
    }
    if (serie.users_id !== idUsuario) {
      throw new ForbiddenException('Esa serie está asignada a otro usuario.');
    }
    return { nombre: serie.nombre, idTipoDoc: tipoDoc };
  }

  // Calcula el siguiente correlativo de la serie (obtenerCorrelativo de Laravel) y emite.
  private async emitir(
    serie: { nombre: string; idTipoDoc: string },
    enviar: (correlativo: number) => Promise<RespuestaSunat>,
  ) {
    const ultimo = await this.prisma.comprobantes.aggregate({
      where: { serieComprobante: serie.nombre },
      _max: { numComprobante: true },
    });
    const correlativo = (ultimo._max.numComprobante ?? 0) + 1;
    const respuesta = await enviar(correlativo);
    return { correlativo, respuesta };
  }

  private registrarComprobante(
    tx: Tx,
    d: {
      idMatricula: number;
      idPago: number;
      tipoDoc: string;
      tipoOperacion?: string;
      serie: string;
      correlativo: number;
      total: number;
      respuesta: RespuestaSunat;
      docRelacionado?: string;
    },
  ) {
    return tx.comprobantes.create({
      data: {
        idMatricula: d.idMatricula,
        idPago: d.idPago,
        tipoDoc: d.tipoDoc,
        tipoOperacion: d.tipoOperacion ?? '0101',
        serieComprobante: d.serie,
        numComprobante: d.correlativo,
        fechaHora: ahoraEnLima(),
        tipoPago: 'Contado',
        monedaPago: 'PEN',
        totalComprobante: d.total,
        igv: igvIncluido(d.total),
        sunat_estado: '1',
        sunat_descripcion: d.respuesta.descripcion,
        sunat_cdr: d.respuesta.cdr,
        sunat_xml: d.respuesta.xml,
        sunat_pdf: d.respuesta.pdf,
        doc_relacionado: d.docRelacionado ?? null,
      },
    });
  }

  // Ejecuta una transacción y traduce errores de la base de datos a mensajes claros
  private async guardar<T>(trabajo: (tx: Tx) => Promise<T>) {
    try {
      return await this.prisma.$transaction(trabajo);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2020') {
        throw new BadRequestException(
          'El monto supera lo que acepta la tabla comprobantes (S/ 999.99). Ejecuta el comando de ampliación de la guía.',
        );
      }
      throw error;
    }
  }

  private async buscarObservacion(idObservacion: number) {
    const obs = await this.prisma.observaciones_creditos.findUnique({ where: { idObservacion } });
    if (!obs) throw new NotFoundException('La observación no existe.');
    return obs;
  }
}

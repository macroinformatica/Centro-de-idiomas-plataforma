import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { FinanzasService } from '../finanzas/finanzas.service.js';
import { aFecha, aTexto, hoyEnLima } from '../comun/fechas.js';
import { aCentimos, aSoles, estadoDeCuotas } from '../finanzas/calculos.js';

const DIA = 86_400_000;
const sumarDias = (fecha: string, dias: number) => aTexto(new Date(aFecha(fecha).getTime() + dias * DIA));
const diasEntre = (desde: string, hasta: string) => Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA);
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const PREFIJO_RECORDATORIO = 'Recordatorio por WhatsApp';

const NOMBRE_COMPROBANTE: Record<string, string> = { '01': 'Factura', '03': 'Boleta', '07': 'Nota de crédito' };

// Cobranza (cuotas vencidas y por vencer), cierre de caja y estado de cuenta del alumno
@Injectable()
export class CobranzaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finanzas: FinanzasService,
  ) {}

  // ───────────── Cartera: todos los créditos con saldo ─────────────

  private async cartera(hoy: string) {
    const [creditos, cuotas, pagos] = await Promise.all([
      this.prisma.creditos.findMany({ select: { idCredito: true, valorCre: true, idMatricula: true } }),
      this.prisma.cuotas_a_pagar.findMany({ select: { idCredito: true, fechAPagar: true, montoAPagar: true } }),
      this.prisma.pagos.groupBy({ by: ['idCredito'], where: { estado: 1 }, _sum: { valorPago: true } }),
    ]);

    const conSaldo = creditos
      .map((c) => {
        const pagado = Number(pagos.find((p) => p.idCredito === c.idCredito)?._sum.valorPago ?? 0);
        const saldo = aSoles(aCentimos(c.valorCre) - aCentimos(pagado));
        const { cuotas: cronograma } = estadoDeCuotas(
          cuotas
            .filter((q) => q.idCredito === c.idCredito)
            .map((q) => ({ fecha: aTexto(q.fechAPagar), monto: Number(q.montoAPagar) })),
          pagado,
          hoy,
        );
        return { idCredito: c.idCredito, idMatricula: c.idMatricula, saldo, cronograma };
      })
      .filter((c) => c.saldo > 0);

    const matriculas = await this.prisma.matriculas.findMany({
      where: { idMatricula: { in: conSaldo.map((c) => c.idMatricula) } },
      select: { idMatricula: true, idEstudiante: true, idCurso: true },
    });
    const [estudiantes, cursos, recordatorios] = await Promise.all([
      this.prisma.estudiantes.findMany({
        where: { idEstudiante: { in: matriculas.map((m) => m.idEstudiante) } },
        select: { idEstudiante: true, nomEst: true, nroDoc: true, telEst: true, fotoEst: true },
      }),
      this.prisma.cursos.findMany({ where: { idCurso: { in: matriculas.map((m) => m.idCurso) } }, select: { idCurso: true, nomCur: true } }),
      this.prisma.observaciones_creditos.findMany({
        where: { idCredito: { in: conSaldo.map((c) => c.idCredito) }, detalleObs: { startsWith: PREFIJO_RECORDATORIO } },
        orderBy: [{ fechaObs: 'desc' }, { idObservacion: 'desc' }],
        select: { idCredito: true, fechaObs: true },
      }),
    ]);

    return conSaldo.map((c) => {
      const m = matriculas.find((x) => x.idMatricula === c.idMatricula);
      const recordatorio = recordatorios.find((r) => r.idCredito === c.idCredito);
      return {
        ...c,
        estudiante: estudiantes.find((e) => e.idEstudiante === m?.idEstudiante) ?? null,
        curso: cursos.find((x) => x.idCurso === m?.idCurso)?.nomCur ?? null,
        ultimoRecordatorio: recordatorio ? aTexto(recordatorio.fechaObs) : null,
      };
    });
  }

  private coincide(c: { estudiante: { nomEst: string; nroDoc: string } | null; curso: string | null }, buscar?: string) {
    const texto = sinTildes(buscar?.trim() ?? '');
    if (!texto) return true;
    return [c.estudiante?.nomEst, c.estudiante?.nroDoc, c.curso].some((v) => v && sinTildes(v).includes(texto));
  }

  // Créditos con cuotas vencidas: el que más tiempo lleva sin pagar, primero
  async vencidas(buscar?: string) {
    const hoy = hoyEnLima();
    const filas = (await this.cartera(hoy))
      .map((c) => {
        const vencidas = c.cronograma.filter((q) => q.estado === 'VENCIDA');
        const monto = vencidas.reduce((s, q) => s + aCentimos(q.monto) - aCentimos(q.pagado), 0);
        if (!monto) return null;
        const { cronograma: _c, ...resto } = c;
        return {
          ...resto,
          vencido: aSoles(monto),
          cuotasVencidas: vencidas.length,
          desde: vencidas[0].fecha,
          diasAtraso: diasEntre(vencidas[0].fecha, hoy),
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .filter((c) => this.coincide(c, buscar))
      .sort((a, b) => b.diasAtraso - a.diasAtraso || b.vencido - a.vencido);

    return {
      hoy,
      total: aSoles(filas.reduce((s, f) => s + aCentimos(f.vencido), 0)),
      alumnos: new Set(filas.map((f) => f.estudiante?.idEstudiante)).size,
      filas,
    };
  }

  // Cuotas que vencen en los próximos días (para avisar antes de que se atrasen)
  async porVencer(dias: number, buscar?: string) {
    const hoy = hoyEnLima();
    const hasta = sumarDias(hoy, dias);
    const filas = (await this.cartera(hoy))
      .flatMap((c) => {
        const { cronograma, ...resto } = c;
        return cronograma
          .filter((q) => (q.estado === 'PENDIENTE' || q.estado === 'PARCIAL') && q.fecha >= hoy && q.fecha <= hasta)
          .map((q) => ({
            ...resto,
            fecha: q.fecha,
            monto: aSoles(aCentimos(q.monto) - aCentimos(q.pagado)),
            enDias: diasEntre(hoy, q.fecha),
            tieneVencidas: cronograma.some((x) => x.estado === 'VENCIDA'),
          }));
      })
      .filter((c) => this.coincide(c, buscar))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));

    return {
      hoy,
      hasta,
      total: aSoles(filas.reduce((s, f) => s + aCentimos(f.monto), 0)),
      filas,
    };
  }

  // Deja constancia en las observaciones del crédito de que se envió el recordatorio
  async registrarRecordatorio(idCredito: number, detalle: string, idUsuario: number) {
    const credito = await this.prisma.creditos.findUnique({ where: { idCredito } });
    if (!credito) throw new NotFoundException('El crédito no existe.');
    await this.prisma.observaciones_creditos.create({
      data: { idCredito, id: idUsuario, fechaObs: aFecha(hoyEnLima()), detalleObs: `${PREFIJO_RECORDATORIO}: ${detalle}`.slice(0, 1000) },
    });
    return { mensaje: 'Recordatorio registrado.' };
  }

  // ───────────── Cierre de caja ─────────────

  async caja(desde?: string, hasta?: string) {
    const hoy = hoyEnLima();
    const d = desde ?? hoy;
    const h = hasta ?? d;
    if (d > h) throw new BadRequestException('La fecha "desde" debe ser anterior a la fecha "hasta".');
    if (diasEntre(d, h) > 366) throw new BadRequestException('Elige un rango de hasta un año.');

    const pagos = await this.prisma.pagos.findMany({
      where: { fechaPago: { gte: aFecha(d), lte: aFecha(h) } },
      orderBy: [{ fechaPago: 'asc' }, { idPago: 'asc' }],
    });
    const idsCredito = [...new Set(pagos.map((p) => p.idCredito))];
    const [creditos, conceptos, comprobantes, formas] = await Promise.all([
      this.prisma.creditos.findMany({ where: { idCredito: { in: idsCredito } }, select: { idCredito: true, idMatricula: true, periodoCuotas: true } }),
      this.prisma.concepto_creditos.findMany({ where: { idCredito: { in: idsCredito } }, select: { idCredito: true, idProducto: true } }),
      this.prisma.comprobantes.findMany({
        where: { idPago: { in: pagos.map((p) => p.idPago) } },
        select: { idPago: true, tipoDoc: true, serieComprobante: true, numComprobante: true },
      }),
      this.prisma.formas_pago.findMany(),
    ]);
    const [matriculas, productos] = await Promise.all([
      this.prisma.matriculas.findMany({
        where: { idMatricula: { in: creditos.map((c) => c.idMatricula) } },
        select: { idMatricula: true, idEstudiante: true, idCurso: true },
      }),
      this.prisma.productos.findMany({
        where: { idProducto: { in: conceptos.map((c) => c.idProducto) } },
        select: { idProducto: true, nombreProducto: true },
      }),
    ]);
    const [estudiantes, cursos] = await Promise.all([
      this.prisma.estudiantes.findMany({
        where: { idEstudiante: { in: matriculas.map((m) => m.idEstudiante) } },
        select: { idEstudiante: true, nomEst: true, nroDoc: true },
      }),
      this.prisma.cursos.findMany({ where: { idCurso: { in: matriculas.map((m) => m.idCurso) } }, select: { idCurso: true, nomCur: true } }),
    ]);

    const filas = pagos.map((p) => {
      const credito = creditos.find((c) => c.idCredito === p.idCredito);
      const m = matriculas.find((x) => x.idMatricula === credito?.idMatricula);
      const nombres = conceptos
        .filter((c) => c.idCredito === p.idCredito)
        .map((c) => productos.find((x) => x.idProducto === c.idProducto)?.nombreProducto ?? 'Producto');
      const comp = comprobantes.find((c) => c.idPago === p.idPago && c.tipoDoc !== '07');
      return {
        idPago: p.idPago,
        idCredito: p.idCredito,
        fecha: aTexto(p.fechaPago),
        estudiante: estudiantes.find((e) => e.idEstudiante === m?.idEstudiante) ?? null,
        curso: cursos.find((c) => c.idCurso === m?.idCurso)?.nomCur ?? null,
        concepto: credito?.periodoCuotas === 'NINGUNO' ? nombres.join(', ') : `Cuota: ${nombres.join(', ')}`,
        formaPago: formas.find((f) => f.idFormaPago === p.idFormaPago)?.nombreFP ?? '—',
        comprobante: comp ? `${NOMBRE_COMPROBANTE[comp.tipoDoc ?? ''] ?? comp.tipoDoc} ${comp.serieComprobante}-${comp.numComprobante}` : null,
        monto: Number(p.valorPago),
        anulado: p.estado !== 1,
      };
    });

    const activos = filas.filter((f) => !f.anulado);
    const anulados = filas.filter((f) => f.anulado);
    const suma = (lista: typeof filas) => aSoles(lista.reduce((s, f) => s + aCentimos(f.monto), 0));

    return {
      desde: d,
      hasta: h,
      total: suma(activos),
      cantidad: activos.length,
      anulados: { total: suma(anulados), cantidad: anulados.length },
      porFormaPago: formas
        .map((f) => {
          const propios = activos.filter((x) => x.formaPago === f.nombreFP);
          return { nombre: f.nombreFP, cantidad: propios.length, total: suma(propios) };
        })
        .filter((f) => f.cantidad > 0)
        .sort((a, b) => b.total - a.total),
      filas,
    };
  }

  // ───────────── Estado de cuenta del alumno ─────────────

  async misPagos(idEstudiante: number) {
    const matriculas = await this.prisma.matriculas.findMany({
      where: { idEstudiante },
      orderBy: { fecMat: 'desc' },
      select: { idMatricula: true },
    });
    const resumenes = await Promise.all(matriculas.map((m) => this.finanzas.resumenMatricula(m.idMatricula)));
    const conMovimiento = resumenes.filter((r) => r.creditos.length > 0);
    return {
      totales: {
        total: aSoles(conMovimiento.reduce((s, r) => s + aCentimos(r.totales.total), 0)),
        pagado: aSoles(conMovimiento.reduce((s, r) => s + aCentimos(r.totales.pagado), 0)),
        saldo: aSoles(conMovimiento.reduce((s, r) => s + aCentimos(r.totales.saldo), 0)),
      },
      matriculas: conMovimiento.map((r) => ({
        idMatricula: r.matricula.idMatricula,
        curso: r.matricula.curso,
        totales: r.totales,
        creditos: r.creditos,
        pagos: r.pagos,
      })),
    };
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DocenteService } from '../docente/docente.service.js';
import { aFecha, aTexto, ahoraEnLima, hoyEnLima } from '../comun/fechas.js';
import { resumenModulo } from '../comun/notas.js';
import { aCentimos, aSoles, estadoDeCuotas } from '../finanzas/calculos.js';
import { ventanaTarea } from '../docente/tareas-comun.js';
import { CalificadorService, horaTexto, intentoCerrado, notaNumero, ventana } from '../cuestionarios/calificador.service.js';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];

// "2026-10" → primer día del mes n meses antes/después
function mesDesplazado(anioMes: string, n: number) {
  const [a, m] = anioMes.split('-').map(Number);
  const fecha = new Date(Date.UTC(a, m - 1 + n, 1));
  return fecha.toISOString().slice(0, 7);
}

const DIA = 86_400_000;
const diasEntre = (desde: string, hasta: string) => Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA);

// Saldo, cuotas vencidas y próxima cuota de un crédito (mismas reglas que Pagos)
function resumenCredito(
  valorCre: unknown,
  pagado: number,
  cuotas: { fechAPagar: Date; montoAPagar: unknown }[],
  hoy: string,
) {
  const { cuotas: cronograma } = estadoDeCuotas(
    cuotas.map((c) => ({ fecha: aTexto(c.fechAPagar), monto: Number(c.montoAPagar) })),
    pagado,
    hoy,
  );
  const vencidas = cronograma.filter((c) => c.estado === 'VENCIDA');
  const proxima = cronograma.find((c) => c.estado !== 'PAGADA' && c.estado !== 'VENCIDA') ?? null;
  return {
    saldo: aSoles(aCentimos(valorCre) - aCentimos(pagado)),
    vencido: aSoles(vencidas.reduce((s, c) => s + aCentimos(c.monto) - aCentimos(c.pagado), 0)),
    vencidaDesde: vencidas[0]?.fecha ?? null,
    proxima: proxima ? { fecha: proxima.fecha, monto: aSoles(aCentimos(proxima.monto) - aCentimos(proxima.pagado)) } : null,
  };
}

// Números del panel de inicio para cada rol
@Injectable()
export class PanelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly docente: DocenteService,
    private readonly calificador: CalificadorService,
  ) {}

  // ───────────── Administrador ─────────────

  async administrador() {
    const hoy = hoyEnLima();
    const mes = hoy.slice(0, 7);
    const inicioMes = `${mes}-01`;
    const dia = Number(hoy.slice(8, 10));
    // Mismo tramo del mes pasado (del 1 al mismo día) para comparar en igualdad
    const mesPasado = mesDesplazado(mes, -1);
    const finTramoPasado = new Date(Math.min(aFecha(`${mesPasado}-01`).getTime() + (dia - 1) * DIA, aFecha(inicioMes).getTime() - DIA));
    const inicio6 = `${mesDesplazado(mes, -5)}-01`;

    const [pagos6, matriculasMes, estudiantes, estudiantesMes, formas, ultimos] = await Promise.all([
      this.prisma.pagos.findMany({
        where: { estado: 1, fechaPago: { gte: aFecha(inicio6) } },
        select: { fechaPago: true, valorPago: true, idFormaPago: true },
      }),
      this.prisma.matriculas.count({ where: { fecMat: { gte: aFecha(inicioMes) } } }),
      this.prisma.estudiantes.count(),
      this.prisma.estudiantes.count({ where: { fecCre: { gte: aFecha(inicioMes) } } }),
      this.prisma.formas_pago.findMany(),
      this.prisma.pagos.findMany({ orderBy: [{ fechaPago: 'desc' }, { idPago: 'desc' }], take: 6 }),
    ]);

    const suma = (filtro: (p: (typeof pagos6)[number]) => boolean) =>
      aSoles(pagos6.filter(filtro).reduce((s, p) => s + aCentimos(p.valorPago), 0));
    const textoPago = (p: (typeof pagos6)[number]) => aTexto(p.fechaPago);

    const meses = Array.from({ length: 6 }, (_, i) => mesDesplazado(mes, i - 5)).map((m) => ({
      mes: m,
      etiqueta: `${MESES[Number(m.slice(5, 7)) - 1]}${m.slice(5, 7) === '01' || m === mesDesplazado(mes, -5) ? ` ${m.slice(2, 4)}` : ''}`,
      total: suma((p) => textoPago(p).startsWith(m)),
    }));

    const delMes = pagos6.filter((p) => textoPago(p) >= inicioMes);
    const porForma = formas
      .map((f) => ({
        nombre: f.nombreFP,
        total: aSoles(delMes.filter((p) => p.idFormaPago === f.idFormaPago).reduce((s, p) => s + aCentimos(p.valorPago), 0)),
      }))
      .filter((f) => f.total > 0)
      .sort((a, b) => b.total - a.total);

    return {
      hoy,
      cobradoHoy: suma((p) => textoPago(p) === hoy),
      cobradoMes: suma((p) => textoPago(p) >= inicioMes),
      cobradoTramoPasado: suma((p) => textoPago(p) >= `${mesPasado}-01` && p.fechaPago <= finTramoPasado),
      matriculasMes,
      estudiantes,
      estudiantesMes,
      ingresosPorMes: meses,
      porFormaPago: porForma,
      morosos: await this.morosos(hoy),
      ultimosPagos: await this.describirPagos(ultimos, formas),
    };
  }

  // Alumnos con cuotas vencidas sin pagar, de la deuda más antigua a la más reciente
  private async morosos(hoy: string) {
    const [creditos, cuotas, pagos] = await Promise.all([
      this.prisma.creditos.findMany({ select: { idCredito: true, valorCre: true, idMatricula: true } }),
      this.prisma.cuotas_a_pagar.findMany({ where: { fechAPagar: { lt: aFecha(hoy) } }, select: { idCredito: true, fechAPagar: true, montoAPagar: true } }),
      this.prisma.pagos.groupBy({ by: ['idCredito'], where: { estado: 1 }, _sum: { valorPago: true } }),
    ]);
    const conVencidas = creditos
      .map((c) => {
        const pagado = Number(pagos.find((p) => p.idCredito === c.idCredito)?._sum.valorPago ?? 0);
        // solo hacen falta las cuotas ya vencidas: lo pagado cubre primero las más antiguas
        const r = resumenCredito(c.valorCre, pagado, cuotas.filter((q) => q.idCredito === c.idCredito), hoy);
        return { ...c, ...r };
      })
      .filter((c) => c.vencido > 0);

    const matriculas = await this.prisma.matriculas.findMany({
      where: { idMatricula: { in: conVencidas.map((c) => c.idMatricula) } },
      select: { idMatricula: true, idEstudiante: true, idCurso: true },
    });
    const [estudiantes, cursos] = await Promise.all([
      this.prisma.estudiantes.findMany({
        where: { idEstudiante: { in: matriculas.map((m) => m.idEstudiante) } },
        select: { idEstudiante: true, nomEst: true, telEst: true, fotoEst: true },
      }),
      this.prisma.cursos.findMany({ where: { idCurso: { in: matriculas.map((m) => m.idCurso) } }, select: { idCurso: true, nomCur: true } }),
    ]);

    const lista = conVencidas
      .map((c) => {
        const m = matriculas.find((x) => x.idMatricula === c.idMatricula);
        return {
          idCredito: c.idCredito,
          estudiante: estudiantes.find((e) => e.idEstudiante === m?.idEstudiante) ?? null,
          curso: cursos.find((x) => x.idCurso === m?.idCurso)?.nomCur ?? null,
          vencido: c.vencido,
          desde: c.vencidaDesde!,
          diasAtraso: diasEntre(c.vencidaDesde!, hoy),
        };
      })
      .sort((a, b) => b.diasAtraso - a.diasAtraso);

    return {
      total: aSoles(lista.reduce((s, x) => s + aCentimos(x.vencido), 0)),
      alumnos: new Set(lista.map((x) => x.estudiante?.idEstudiante)).size,
      lista: lista.slice(0, 6),
    };
  }

  private async describirPagos(
    pagos: { idPago: number; fechaPago: Date; valorPago: unknown; estado: number; idFormaPago: number; idCredito: number }[],
    formas: { idFormaPago: number; nombreFP: string }[],
  ) {
    const creditos = await this.prisma.creditos.findMany({
      where: { idCredito: { in: pagos.map((p) => p.idCredito) } },
      select: { idCredito: true, idMatricula: true },
    });
    const matriculas = await this.prisma.matriculas.findMany({
      where: { idMatricula: { in: creditos.map((c) => c.idMatricula) } },
      select: { idMatricula: true, idEstudiante: true },
    });
    const estudiantes = await this.prisma.estudiantes.findMany({
      where: { idEstudiante: { in: matriculas.map((m) => m.idEstudiante) } },
      select: { idEstudiante: true, nomEst: true, fotoEst: true },
    });
    return pagos.map((p) => {
      const m = matriculas.find((x) => x.idMatricula === creditos.find((c) => c.idCredito === p.idCredito)?.idMatricula);
      return {
        idPago: p.idPago,
        idCredito: p.idCredito,
        fecha: aTexto(p.fechaPago),
        monto: Number(p.valorPago),
        anulado: p.estado !== 1,
        formaPago: formas.find((f) => f.idFormaPago === p.idFormaPago)?.nombreFP ?? null,
        estudiante: estudiantes.find((e) => e.idEstudiante === m?.idEstudiante) ?? null,
      };
    });
  }

  // ───────────── Docente ─────────────

  async docenteInicio(idDocente: number) {
    const hoy = hoyEnLima();
    const grupos = await this.docente.misGrupos(idDocente);
    const lecciones = await this.prisma.lecciones.findMany({
      where: { idGrupo: { in: grupos.map((g) => g.idGrupo) } },
      select: { idLeccion: true, idGrupo: true, nroModulo: true, tipo: true },
    });
    const [tareas, cuestionarios] = await Promise.all([
      this.prisma.recursos.findMany({
        where: { idLeccion: { in: lecciones.filter((l) => l.tipo === 'TAREA').map((l) => l.idLeccion) }, tipo: 'TAREA' },
      }),
      this.prisma.cuestionarios.findMany({
        where: { idLeccion: { in: lecciones.filter((l) => l.tipo === 'EXAMEN').map((l) => l.idLeccion) } },
      }),
    ]);
    const [sinRevisar, intentos] = await Promise.all([
      this.prisma.entrega_tareas.findMany({
        where: { idRecurso: { in: tareas.map((t) => t.idRecurso) }, fechaRevision: null, devuelta: false },
        select: { idRecurso: true, fechaEntrega: true },
      }),
      this.prisma.estudiante_cuestionarios.findMany({
        where: { idCuestionario: { in: cuestionarios.map((c) => c.idCuestionario) } },
        select: { idEstCuestionario: true, idCuestionario: true, fechaCreacion: true, nota: true, fechaEntrega: true },
      }),
    ]);

    const ubicar = (idLeccion: number) => {
      const l = lecciones.find((x) => x.idLeccion === idLeccion)!;
      const g = grupos.find((x) => x.idGrupo === l.idGrupo)!;
      return { idGrupo: g.idGrupo, nombreGrupo: g.nombreGrupo, curso: g.curso?.nomCur ?? null, nroModulo: l.nroModulo };
    };

    const porCalificar = tareas
      .map((t) => {
        const propias = sinRevisar.filter((e) => e.idRecurso === t.idRecurso);
        return {
          idRecurso: t.idRecurso,
          titulo: t.titulo,
          ...ubicar(t.idLeccion),
          pendientes: propias.length,
          ultima: propias.length ? propias.map((e) => e.fechaEntrega.toISOString().slice(0, 19)).sort().at(-1)! : null,
        };
      })
      .filter((t) => t.pendientes > 0)
      .sort((a, b) => (b.ultima ?? '').localeCompare(a.ultima ?? ''));

    // Tareas que cierran en los próximos 7 días
    const enSiete = aTexto(new Date(aFecha(hoy).getTime() + 7 * DIA));
    const porCerrar = tareas
      .filter((t) => t.fechaFin && aTexto(t.fechaFin) >= hoy && aTexto(t.fechaFin) <= enSiete)
      .map((t) => ({
        idRecurso: t.idRecurso,
        titulo: t.titulo,
        ...ubicar(t.idLeccion),
        fechaFin: aTexto(t.fechaFin!),
        horaFin: horaTexto(t.horaFin),
      }))
      .sort((a, b) => `${a.fechaFin}${a.horaFin}`.localeCompare(`${b.fechaFin}${b.horaFin}`));

    // Exámenes que los alumnos pueden dar ahora mismo
    const examenesAbiertos = cuestionarios.filter((c) => ventana(c) === 'ABIERTA').length;

    return {
      grupos: grupos.length,
      alumnos: grupos.reduce((s, g) => s + g.alumnos, 0),
      entregasPorCalificar: porCalificar.reduce((s, t) => s + t.pendientes, 0),
      examenesAbiertos,
      intentosEnCurso: intentos.filter((i) => !intentoCerrado(i)).length,
      porCalificar: porCalificar.slice(0, 6),
      porCerrar: porCerrar.slice(0, 6),
      misGrupos: grupos.slice(0, 6).map((g) => ({ idGrupo: g.idGrupo, nombreGrupo: g.nombreGrupo, curso: g.curso?.nomCur ?? null, alumnos: g.alumnos })),
    };
  }

  // ───────────── Estudiante ─────────────

  async estudianteInicio(idEstudiante: number) {
    const hoy = hoyEnLima();
    const ahora = ahoraEnLima();
    const matriculas = await this.prisma.matriculas.findMany({ where: { idEstudiante }, select: { idMatricula: true, idCurso: true } });
    const modulos = await this.prisma.modulos.findMany({ where: { idMatricula: { in: matriculas.map((m) => m.idMatricula) } } });
    const grupos = await this.prisma.grupos.findMany({
      where: { idGrupo: { in: [...new Set(modulos.map((m) => m.idGrupo))] } },
      select: { idGrupo: true, nombreGrupo: true, idCurso: true },
    });
    const cursos = await this.prisma.cursos.findMany({
      where: { idCurso: { in: [...new Set([...grupos.map((g) => g.idCurso), ...matriculas.map((m) => m.idCurso)])] } },
      select: { idCurso: true, nomCur: true },
    });
    const nombreCurso = (idCurso: number) => cursos.find((c) => c.idCurso === idCurso)?.nomCur ?? null;

    // Lecciones de mis módulos (grupo + número de módulo)
    const leccionesTodas = await this.prisma.lecciones.findMany({
      where: { idGrupo: { in: grupos.map((g) => g.idGrupo) } },
      select: { idLeccion: true, idGrupo: true, nroModulo: true, tipo: true },
    });
    const lecciones = leccionesTodas.filter((l) => modulos.some((m) => m.idGrupo === l.idGrupo && m.nroModulo === l.nroModulo));
    const ubicar = (idLeccion: number) => {
      const l = lecciones.find((x) => x.idLeccion === idLeccion)!;
      const g = grupos.find((x) => x.idGrupo === l.idGrupo)!;
      return { idGrupo: g.idGrupo, curso: nombreCurso(g.idCurso), nroModulo: l.nroModulo };
    };

    const [tareas, cuestionarios] = await Promise.all([
      this.prisma.recursos.findMany({
        where: { idLeccion: { in: lecciones.filter((l) => l.tipo === 'TAREA').map((l) => l.idLeccion) }, tipo: 'TAREA' },
      }),
      this.prisma.cuestionarios.findMany({
        where: { idLeccion: { in: lecciones.filter((l) => l.tipo === 'EXAMEN').map((l) => l.idLeccion) } },
      }),
    ]);
    const [entregas, intentosCrudos, preguntas] = await Promise.all([
      this.prisma.entrega_tareas.findMany({ where: { idEstudiante, idRecurso: { in: tareas.map((t) => t.idRecurso) } } }),
      this.prisma.estudiante_cuestionarios.findMany({
        where: { idEstudiante, idCuestionario: { in: cuestionarios.map((c) => c.idCuestionario) } },
      }),
      this.prisma.cuestionario_preguntas.findMany({
        where: { idCuestionario: { in: cuestionarios.map((c) => c.idCuestionario) } },
        select: { idCuestionario: true, puntajeTD: true },
      }),
    ]);
    const intentos = await this.calificador.cerrarVencidos(intentosCrudos, cuestionarios);

    // Tareas que todavía no entregué y siguen recibiendo (también fuera de plazo si se acepta tarde),
    // más las que el docente me devolvió para corregir (la que cierra antes, primero)
    const ya = ahora.toISOString().slice(0, 19);
    const pendiente = (t: (typeof tareas)[number]) => {
      const e = entregas.find((x) => x.idRecurso === t.idRecurso);
      if (e) return e.devuelta;
      const v = ventanaTarea(t, ya);
      return v === 'ABIERTA' || v === 'TARDE';
    };
    const tareasPendientes = tareas
      .filter(pendiente)
      .map((t) => ({
        idRecurso: t.idRecurso,
        titulo: t.titulo,
        ...ubicar(t.idLeccion),
        fechaFin: t.fechaFin ? aTexto(t.fechaFin) : null,
        horaFin: horaTexto(t.horaFin),
        devuelta: entregas.some((e) => e.idRecurso === t.idRecurso && e.devuelta),
        tarde: ventanaTarea(t, ya) === 'TARDE',
      }))
      .sort((a, b) => (a.fechaFin ?? '9999').localeCompare(b.fechaFin ?? '9999'));

    const examenesPendientes = cuestionarios
      .map((c) => {
        const propios = intentos.filter((i) => i.idCuestionario === c.idCuestionario);
        const enCurso = propios.some((i) => !intentoCerrado(i));
        const hayPreguntas = preguntas.some((p) => p.idCuestionario === c.idCuestionario);
        const puede = hayPreguntas && ventana(c) === 'ABIERTA' && propios.length === 0;
        return {
          idCuestionario: c.idCuestionario,
          titulo: c.titulo,
          ...ubicar(c.idLeccion),
          minutos: c.timeDisponible,
          enCurso,
          visible: enCurso || puede,
        };
      })
      .filter((c) => c.visible)
      .map(({ visible: _v, ...c }) => c);

    // Últimas calificaciones: tareas revisadas y exámenes terminados
    const calificaciones = [
      ...entregas
        .filter((e) => e.fechaRevision && e.nota !== null)
        .map((e) => {
          const t = tareas.find((x) => x.idRecurso === e.idRecurso)!;
          return {
            tipo: 'TAREA' as const,
            id: t.idRecurso,
            titulo: t.titulo,
            ...ubicar(t.idLeccion),
            nota: Number(e.nota),
            sobre: 20,
            fecha: e.fechaRevision!.toISOString().slice(0, 19),
          };
        }),
      ...intentos
        .filter((i) => intentoCerrado(i) && notaNumero(i.nota) !== null)
        .map((i) => {
          const c = cuestionarios.find((x) => x.idCuestionario === i.idCuestionario)!;
          return {
            tipo: 'EXAMEN' as const,
            id: i.idEstCuestionario,
            titulo: c.titulo,
            ...ubicar(c.idLeccion),
            nota: notaNumero(i.nota)!,
            sobre: preguntas.filter((p) => p.idCuestionario === c.idCuestionario).reduce((s, p) => s + p.puntajeTD, 0),
            fecha: (i.fechaEntrega ?? i.fechaCreacion).toISOString().slice(0, 19),
          };
        }),
    ]
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(0, 5);

    // Nota final del último módulo con notas de cada curso
    const promedios = grupos.map((g) => {
      const propios = modulos.filter((m) => m.idGrupo === g.idGrupo).sort((a, b) => b.nroModulo - a.nroModulo);
      const conNotas = propios.map((m) => ({ m, r: resumenModulo(m) })).find((x) => x.r.tieneNotas);
      return {
        idGrupo: g.idGrupo,
        curso: nombreCurso(g.idCurso),
        nroModulo: conNotas?.m.nroModulo ?? propios.at(-1)?.nroModulo ?? 1,
        final: conNotas ? (conNotas.r.final2 ?? conNotas.r.final) : null,
      };
    });

    // Estado de cuenta
    const creditos = await this.prisma.creditos.findMany({
      where: { idMatricula: { in: matriculas.map((m) => m.idMatricula) } },
      select: { idCredito: true, valorCre: true, idMatricula: true },
    });
    const [cuotas, pagos] = await Promise.all([
      this.prisma.cuotas_a_pagar.findMany({ where: { idCredito: { in: creditos.map((c) => c.idCredito) } } }),
      this.prisma.pagos.groupBy({ by: ['idCredito'], where: { estado: 1, idCredito: { in: creditos.map((c) => c.idCredito) } }, _sum: { valorPago: true } }),
    ]);
    const resumenes = creditos.map((c) =>
      resumenCredito(
        c.valorCre,
        Number(pagos.find((p) => p.idCredito === c.idCredito)?._sum.valorPago ?? 0),
        cuotas.filter((q) => q.idCredito === c.idCredito),
        hoy,
      ),
    );
    const proximas = resumenes.map((r) => r.proxima).filter((p): p is NonNullable<typeof p> => p !== null);
    const proxima = proximas.sort((a, b) => a.fecha.localeCompare(b.fecha))[0] ?? null;

    return {
      tareasPendientes: tareasPendientes.slice(0, 6),
      totalTareasPendientes: tareasPendientes.length,
      examenesPendientes,
      calificaciones,
      promedios,
      cuenta: {
        saldo: aSoles(resumenes.reduce((s, r) => s + aCentimos(r.saldo), 0)),
        vencido: aSoles(resumenes.reduce((s, r) => s + aCentimos(r.vencido), 0)),
        proxima,
      },
    };
  }
}

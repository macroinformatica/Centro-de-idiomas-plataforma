import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { aTexto, ahoraEnLima } from '../comun/fechas.js';

// Reglas compartidas de los cuestionarios (docente y estudiante)

export const horaTexto = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(11, 16) : null);
export const aHora = (texto?: string | null) => (texto ? new Date(`1970-01-01T${texto}:00Z`) : null);
export const isoLocal = (fecha: Date | null) => (fecha ? fecha.toISOString().slice(0, 19) : null);

// Laravel guardaba " EXAMEN RECUPERACION" con un espacio adelante
export const tipoLimpio = (tipo: string) => tipo.trim();

// Laravel guardaba el enunciado como HTML (editor Summernote). Aquí se muestra como texto plano.
export function textoPlano(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export type Cuestionario = {
  idCuestionario: number;
  restringir_fecha: boolean;
  fechaInicio: Date | null;
  horaInicio: Date | null;
  fechaFin: Date | null;
  horaFin: Date | null;
  timeDisponible: number;
};

export type Intento = {
  idEstCuestionario: number;
  fechaCreacion: Date;
  nota: unknown;
  fechaEntrega: Date | null;
};

const inicioVentana = (c: Cuestionario) =>
  c.restringir_fecha && c.fechaInicio
    ? new Date(`${aTexto(c.fechaInicio)}T${horaTexto(c.horaInicio) ?? '00:00'}:00Z`)
    : null;

const finVentana = (c: Cuestionario) =>
  c.restringir_fecha && c.fechaFin ? new Date(`${aTexto(c.fechaFin)}T${horaTexto(c.horaFin) ?? '23:59'}:59Z`) : null;

// PRONTO: todavía no abre · ABIERTA · CERRADA: ya pasó la fecha límite
export function ventana(c: Cuestionario, ahora = ahoraEnLima()) {
  const inicio = inicioVentana(c);
  const fin = finVentana(c);
  if (inicio && ahora < inicio) return 'PRONTO' as const;
  if (fin && ahora > fin) return 'CERRADA' as const;
  return 'ABIERTA' as const;
}

// Hasta cuándo puede responder: los minutos del examen, sin pasar el cierre
export function limiteIntento(c: Cuestionario, i: Intento) {
  const porTiempo = new Date(i.fechaCreacion.getTime() + c.timeDisponible * 60_000);
  const fin = finVentana(c);
  return fin && fin < porTiempo ? fin : porTiempo;
}

// Un intento terminó si ya se entregó o si ya tiene nota (Laravel ponía 0 al vencer sin entregar)
export const intentoCerrado = (i: Intento) => i.fechaEntrega !== null || (i.nota !== null && i.nota !== undefined);

export const notaNumero = (n: unknown) => (n === null || n === undefined ? null : Number(n));

@Injectable()
export class CalificadorService {
  constructor(private readonly prisma: PrismaService) {}

  async preguntasConOpciones(idCuestionario: number) {
    const preguntas = await this.prisma.cuestionario_preguntas.findMany({
      where: { idCuestionario },
      orderBy: { idPregunta: 'asc' },
    });
    const opciones = await this.prisma.pregunta_respuestas.findMany({
      where: { idPregunta: { in: preguntas.map((p) => p.idPregunta) } },
      orderBy: [{ idPregunta: 'asc' }, { enumerarTD: 'asc' }],
    });
    return preguntas.map((p) => ({
      idPregunta: p.idPregunta,
      enunciado: textoPlano(p.preguntaEnunciadoTD),
      tipo: tipoLimpio(p.tipoPreg),
      puntaje: p.puntajeTD,
      opciones: opciones
        .filter((o) => o.idPregunta === p.idPregunta)
        .map((o) => ({ idRespuesta: o.idRespuesta, texto: o.opcionRespTD, correcta: Boolean(o.respuestaTD) })),
    }));
  }

  // Respuestas marcadas en un intento: { idPregunta: [idRespuesta, …] }
  async marcadas(idEstCuestionario: number) {
    const filas = await this.prisma.estudiante_respuestacuestionario.findMany({ where: { idEstCuestionario } });
    const mapa = new Map<number, number[]>();
    for (const f of filas) mapa.set(f.idPregunta, [...(mapa.get(f.idPregunta) ?? []), f.idRespuesta]);
    return mapa;
  }

  // Una pregunta vale su puntaje solo si se marcó exactamente el conjunto de opciones correctas.
  // (Laravel daba el puntaje aunque además se marcaran opciones incorrectas.)
  calificar(
    preguntas: Awaited<ReturnType<CalificadorService['preguntasConOpciones']>>,
    marcadas: Map<number, number[]>,
  ) {
    const resultado = new Map<number, boolean>();
    let nota = 0;
    for (const p of preguntas) {
      const correctas = p.opciones.filter((o) => o.correcta).map((o) => o.idRespuesta);
      const elegidas = new Set(marcadas.get(p.idPregunta) ?? []);
      const bien = correctas.length > 0 && elegidas.size === correctas.length && correctas.every((id) => elegidas.has(id));
      resultado.set(p.idPregunta, bien);
      if (bien) nota += p.puntaje;
    }
    return { nota, resultado };
  }

  // Califica y cierra el intento (al entregar o cuando se acabó el tiempo)
  async cerrar(c: Cuestionario, i: Intento, alVencer = false) {
    const [preguntas, marcadas] = await Promise.all([
      this.preguntasConOpciones(c.idCuestionario),
      this.marcadas(i.idEstCuestionario),
    ]);
    const { nota } = this.calificar(preguntas, marcadas);
    const ahora = ahoraEnLima();
    const limite = limiteIntento(c, i);
    return this.prisma.estudiante_cuestionarios.update({
      where: { idEstCuestionario: i.idEstCuestionario },
      data: { nota, fechaEntrega: alVencer || ahora > limite ? limite : ahora },
    });
  }

  // Cierra los intentos cuyo tiempo ya terminó (se califica lo que alcanzó a marcar)
  async cerrarVencidos<T extends Intento & { idCuestionario: number }>(intentos: T[], cuestionarios: Cuestionario[]) {
    const ahora = ahoraEnLima();
    const actualizados: T[] = [];
    for (const i of intentos) {
      const c = cuestionarios.find((x) => x.idCuestionario === i.idCuestionario);
      if (c && !intentoCerrado(i) && ahora > limiteIntento(c, i)) {
        const cerrado = await this.cerrar(c, i, true);
        actualizados.push({ ...i, nota: cerrado.nota, fechaEntrega: cerrado.fechaEntrega });
      } else {
        actualizados.push(i);
      }
    }
    return actualizados;
  }
}

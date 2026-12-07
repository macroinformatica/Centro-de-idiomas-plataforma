// Tipos de datos que devuelve el backend de pagos y créditos

export type EstadoCredito = 'PAGADO' | 'AL_DIA' | 'MORA'
export type EstadoCuota = 'PAGADA' | 'PARCIAL' | 'PENDIENTE' | 'VENCIDA'

export interface Producto {
  idProducto: number
  nombreProducto: string
  precio: number
}

export interface Catalogos {
  productos: Producto[]
  descuentos: { idTipoDescuento: number; nombreTP: string; valorPorcentaje: number }[]
  formasPago: { idFormaPago: number; nombreFP: string }[]
  series: { idSerieDoc: number; idTipoDoc: string | null; nombre: string | null }[]
  facturacionElectronica: boolean
}

export interface Comprobante {
  tipo: string
  numero: string
  pdf: string | null
  xml: string | null
  cdr: string | null
  descripcion: string | null
}

export interface Pago {
  idPago: number
  idCredito: number
  fechaPago: string
  fechaAsiento: string
  detallePago: string | null
  valorPago: number
  anulado: boolean
  formaPago: string | null
  comprobante: Comprobante | null
  notaCredito: Comprobante | null
}

export interface Cuota {
  idCuotaAPagar: number
  fecha: string
  monto: number
  pagado: number
  estado: EstadoCuota
}

export interface MatriculaResumen {
  idMatricula: number
  fecMat: string
  estudiante: { idEstudiante: number; nomEst: string; nroDoc: string; tipoDoc: string; fotoEst: string | null }
  curso: { idCurso: number; nomCur: string }
}

interface Totales {
  valorCre: number
  pagado: number
  saldo: number
  estado: EstadoCredito
  cuotas: Cuota[]
  proximaCuota: { fecha: string; falta: number } | null
}

export interface CreditoResumen extends Totales {
  idCredito: number
  fechaCre: string
  tipo: 'CONTADO' | 'CREDITO'
  periodoCuotas: string
  nroCuotas: number
  conceptos: string[]
}

export interface FinanzasMatricula {
  matricula: MatriculaResumen
  creditos: CreditoResumen[]
  pagos: Pago[]
  totales: { total: number; pagado: number; saldo: number }
}

export interface DetalleCredito extends Totales {
  idCredito: number
  matricula: MatriculaResumen
  fechaCre: string
  tipo: 'CONTADO' | 'CREDITO'
  periodoCuotas: string
  nroCuotas: number
  pagoAnticipado: number
  observacionesCre: string | null
  conceptos: {
    idConceptoCredito: number
    producto: string
    cantidad: number
    valorUnidad: number
    porcenDescuento: number
    valorDescontado: number
    valorTotal: number
  }[]
  pagos: Pago[]
  observaciones: { idObservacion: number; fechaObs: string; detalleObs: string; usuario: string | null }[]
}

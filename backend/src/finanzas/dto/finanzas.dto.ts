import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const PERIODOS = ['Mensual', 'Quincenal', 'Semanal'] as const;
// 00 = ninguno (pago interno), 01 = factura, 03 = boleta
export const TIPOS_COMPROBANTE = ['00', '01', '03'] as const;

// Un producto que se cobra (libro, pensión, matrícula…)
export class ConceptoDto {
  @Type(() => Number)
  @IsInt({ message: 'Elige un producto.' })
  idProducto: number;

  @Type(() => Number)
  @IsInt({ message: 'La cantidad debe ser un número entero.' })
  @Min(1, { message: 'La cantidad mínima es 1.' })
  @Max(999)
  cantidad: number;

  @Type(() => Number)
  @IsInt()
  @Min(0, { message: 'El descuento no puede ser negativo.' })
  @Max(100, { message: 'El descuento no puede pasar de 100 %.' })
  porcenDescuento: number;
}

// Datos del comprobante (boleta, factura o ninguno)
class ComprobanteDto {
  @IsIn(TIPOS_COMPROBANTE, { message: 'Elige el tipo de comprobante.' })
  idTipoDoc: string;

  // Serie del usuario (B001, F001…). No se usa si el tipo es 00.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idSerieDoc?: number;
}

// Pago al contado de productos (pagarProducto de Laravel)
export class PagoContadoDto extends ComprobanteDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos un producto.' })
  @ValidateNested({ each: true })
  @Type(() => ConceptoDto)
  conceptos: ConceptoDto[];

  @Type(() => Number)
  @IsInt({ message: 'Elige la forma de pago.' })
  idFormaPago: number;

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  detallePago?: string;
}

export class CuotaDto {
  @Matches(FECHA, { message: 'Hay una cuota con fecha no válida.' })
  fecha: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Hay una cuota con monto no válido.' })
  @Min(0.01, { message: 'Cada cuota debe ser mayor que cero.' })
  monto: number;
}

// Crédito en cuotas (store_credito de Laravel)
export class CreditoDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Agrega al menos un producto.' })
  @ValidateNested({ each: true })
  @Type(() => ConceptoDto)
  conceptos: ConceptoDto[];

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El pago inicial no es válido.' })
  @Min(0, { message: 'El pago inicial no puede ser negativo.' })
  pagoAnticipado: number;

  @Matches(FECHA, { message: 'Elige la fecha de la primera cuota.' })
  fechaPrimCuota: string;

  @IsIn(PERIODOS, { message: 'Elige cada cuánto se paga: mensual, quincenal o semanal.' })
  periodoCuotas: string;

  @Type(() => Number)
  @IsInt({ message: 'El número de cuotas debe ser entero.' })
  @Min(1, { message: 'Debe haber al menos 1 cuota.' })
  @Max(60, { message: 'El máximo es 60 cuotas.' })
  nroCuotas: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Genera el cronograma de cuotas.' })
  @ValidateNested({ each: true })
  @Type(() => CuotaDto)
  cuotas: CuotaDto[];

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observacionesCre?: string;
}

// Pago de un crédito (store_pago de Laravel)
export class PagoCreditoDto extends ComprobanteDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El monto no es válido.' })
  @Min(0.01, { message: 'El monto debe ser mayor que cero.' })
  valorPago: number;

  @Matches(FECHA, { message: 'Elige la fecha de pago.' })
  fechaPago: string;

  @IsOptional()
  @Matches(FECHA, { message: 'La fecha de asiento no es válida.' })
  fechaAsiento?: string;

  @Type(() => Number)
  @IsInt({ message: 'Elige la forma de pago.' })
  idFormaPago: number;

  @Transform(recortar)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  detallePago?: string;
}

// Anular un pago (store_notacredito de Laravel)
export class AnularPagoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el motivo de la anulación.' })
  @MaxLength(250)
  motivo: string;
}

export class ObservacionDto {
  @Matches(FECHA, { message: 'Elige la fecha.' })
  fechaObs: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe la observación.' })
  @MaxLength(2000)
  detalleObs: string;
}

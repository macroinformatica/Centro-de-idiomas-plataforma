import { CARGOS } from '../../seguridad/permisos.js';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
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
  MinLength,
} from 'class-validator';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const vacioANulo = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : typeof value === 'string' ? value.trim() : value;

// ───── Productos (ProductoRequest) ─────
export class ProductoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del producto.' })
  @MaxLength(191, { message: 'El nombre no puede pasar de 191 caracteres.' })
  nombreProducto: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Escribe un precio válido, por ejemplo 100 o 99.50.' })
  @Min(0, { message: 'El precio no puede ser negativo.' })
  @Max(99999999, { message: 'El precio es demasiado alto.' })
  precio: number;
}

// ───── Formas de pago (FormaPagoRequest) ─────
export class FormaPagoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre de la forma de pago.' })
  @MaxLength(60, { message: 'El nombre no puede pasar de 60 caracteres.' })
  nombreFP: string;
}

// ───── Tipos de descuento (TipoDescuentoRequest) ─────
export class TipoDescuentoDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del descuento.' })
  @MaxLength(60, { message: 'El nombre no puede pasar de 60 caracteres.' })
  nombreTP: string;

  @Type(() => Number)
  @IsInt({ message: 'El porcentaje debe ser un número entero.' })
  @Min(0, { message: 'El porcentaje mínimo es 0.' })
  @Max(100, { message: 'El porcentaje máximo es 100.' })
  valorPorcentaje: number;
}

// ───── Ajustes de la empresa (AjusteRequest) ─────
export class AjustesDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre de la empresa.' })
  @MaxLength(60, { message: 'El nombre no puede pasar de 60 caracteres.' })
  nombre: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe la dirección.' })
  @MaxLength(191)
  direccion: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el teléfono.' })
  @MaxLength(15, { message: 'El teléfono no puede pasar de 15 caracteres.' })
  telefono: string;

  @Transform(recortar)
  @Matches(/^\d{11}$/, { message: 'El RUC debe tener 11 dígitos.' })
  ruc: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsEmail({}, { message: 'Escribe un correo válido.' })
  @MaxLength(91)
  correo?: string;
}

// ───── Usuarios administradores (UsuarioFormRequest) ─────
export class UsuarioDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el número de documento.' })
  @MaxLength(15, { message: 'El documento no puede pasar de 15 caracteres.' })
  nroDoc: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre.' })
  @MaxLength(191)
  name: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(15, { message: 'El teléfono no puede pasar de 15 caracteres.' })
  telUse?: string;

  @Transform(recortar)
  @IsEmail({}, { message: 'Escribe un correo válido.' })
  @MaxLength(191)
  email: string;

  // Obligatoria al crear; al editar, vacía = no cambia
  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MinLength(4, { message: 'La contraseña debe tener al menos 4 caracteres.' })
  password?: string;

  // Cargo: Administrador (todo), Secretaría o Caja. Si no viene, Administrador.
  @IsOptional()
  @IsIn(CARGOS, { message: 'Elige un cargo válido.' })
  tipUse?: string;
}

export const TIPOS_SERIE = ['00', '01', '03', '07'] as const;

export class SerieDto {
  @IsIn(TIPOS_SERIE, { message: 'Elige el tipo de comprobante.' })
  idTipoDoc: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4}$/, { message: 'La serie debe tener 4 caracteres, por ejemplo B001.' })
  nombre: string;
}

// ───── Mi perfil ─────
// Solo se cambian los campos que llegan. Un texto vacío ("") borra el dato (queda null).
const vacioABorrar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value;

export class PerfilDto {
  // Solo el administrador cambia su nombre aquí (a docentes y estudiantes los registra el administrador)
  @Transform(vacioABorrar)
  @IsOptional()
  @IsString()
  @MaxLength(191)
  nombre?: string | null;

  @Transform(vacioABorrar)
  @IsOptional()
  @IsString()
  @MaxLength(15, { message: 'El teléfono no puede pasar de 15 caracteres.' })
  telefono?: string | null;

  @Transform(vacioABorrar)
  @IsOptional()
  @IsEmail({}, { message: 'Escribe un correo válido.' })
  @MaxLength(191)
  email?: string | null;

  @Transform(vacioABorrar)
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La dirección no puede pasar de 80 caracteres.' })
  direccion?: string | null;

  @Transform(vacioABorrar)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  especialidad?: string | null;
}

export class CambiarClaveDto {
  @IsString()
  @IsNotEmpty({ message: 'Escribe tu contraseña actual.' })
  actual: string;

  // Las reglas (8 caracteres, letras y números) se revisan en el servicio
  @IsString()
  @IsNotEmpty({ message: 'Escribe tu nueva contraseña.' })
  @MaxLength(72, { message: 'La contraseña puede tener hasta 72 caracteres.' })
  nueva: string;
}

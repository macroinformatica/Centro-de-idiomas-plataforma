import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

// Mismos tipos de documento que usabas en Laravel
export const TIPOS_DOCUMENTO = ['1', '6', '4', '7', '-'] as const;
export const GENEROS = ['MASCULINO', 'FEMENINO'] as const;

const vacioANulo = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Llega como formulario (multipart) porque puede traer foto
export class EstudianteDto {
  @IsIn(TIPOS_DOCUMENTO, { message: 'Elige un tipo de documento.' })
  tipoDoc: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El número de documento es obligatorio.' })
  @MaxLength(15, { message: 'El número de documento no puede pasar de 15 caracteres.' })
  nroDoc: string;

  // En Laravel el nombre se guardaba en MAYÚSCULAS
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @IsNotEmpty({ message: 'El nombre del estudiante es obligatorio.' })
  @MaxLength(191, { message: 'El nombre no puede pasar de 191 caracteres.' })
  nomEst: string;

  @IsIn(GENEROS, { message: 'Elige el género.' })
  generoEst: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de nacimiento no es válida.' })
  f_nacimiento?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(15, { message: 'El teléfono no puede pasar de 15 caracteres.' })
  telEst?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La dirección no puede pasar de 80 caracteres.' })
  dirEst?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsEmail({}, { message: 'Escribe un correo válido, por ejemplo nombre@gmail.com.' })
  @MaxLength(191)
  email?: string;

  // Solo al editar: si viene, se cambia la contraseña
  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MinLength(4, { message: 'La nueva contraseña debe tener al menos 4 caracteres.' })
  password?: string;
}

export class ListarEstudiantesDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

// Convierte "" en undefined para que los campos opcionales vacíos no fallen
const vacioANulo = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Datos del docente (como tu DocenteRequest de Laravel)
export class DocenteDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El número de documento es obligatorio.' })
  @MaxLength(15, { message: 'El número de documento no puede pasar de 15 caracteres.' })
  nroDoc: string;

  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El nombre del docente es obligatorio.' })
  @MaxLength(191, { message: 'El nombre no puede pasar de 191 caracteres.' })
  nomDoc: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(15, { message: 'El teléfono no puede pasar de 15 caracteres.' })
  telDoc?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La dirección no puede pasar de 80 caracteres.' })
  dirDoc?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La especialidad no puede pasar de 80 caracteres.' })
  espDoc?: string;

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

// Filtros del listado: /api/docentes?buscar=ramirez&pagina=1
export class ListarDocentesDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

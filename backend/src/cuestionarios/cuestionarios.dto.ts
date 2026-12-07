import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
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
const HORA = /^\d{2}:\d{2}$/;
const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const vacioANulo = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? undefined : value.trim()) : value;

// Los dos tipos de Laravel, más "PRÁCTICA" (no tiene límite y no pasa al registro de notas)
export const TIPOS_CUESTIONARIO = ['EXAMEN FINAL', 'EXAMEN RECUPERACION', 'PRÁCTICA'] as const;
export const TIPOS_PREGUNTA = ['ÚNICA RESPUESTA', 'OPCION MÚLTIPLE', 'VERDADERO O FALSO'] as const;

export class CuestionarioDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el título del examen.' })
  @MaxLength(100, { message: 'El título puede tener hasta 100 caracteres.' })
  titulo: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'La descripción puede tener hasta 250 caracteres.' })
  descripcion?: string;

  @IsIn(TIPOS_CUESTIONARIO, { message: 'Elige el tipo de examen.' })
  tipo: string;

  @IsBoolean()
  restringirFecha: boolean;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(FECHA, { message: 'Fecha de inicio no válida.' })
  fechaInicio?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(HORA, { message: 'Hora de inicio no válida.' })
  horaInicio?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(FECHA, { message: 'Fecha de cierre no válida.' })
  fechaFin?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(HORA, { message: 'Hora de cierre no válida.' })
  horaFin?: string;

  @Type(() => Number)
  @IsInt({ message: 'El tiempo debe ser un número entero de minutos.' })
  @Min(1, { message: 'El tiempo mínimo es 1 minuto.' })
  @Max(300, { message: 'El tiempo máximo es 300 minutos.' })
  minutos: number;

  @Type(() => Number)
  @IsInt({ message: 'Los intentos deben ser un número entero.' })
  @Min(1, { message: 'Debe haber al menos 1 intento.' })
  @Max(10, { message: 'Máximo 10 intentos.' })
  intentos: number;

  @Type(() => Number)
  @IsInt({ message: 'Las preguntas por página deben ser un número entero.' })
  @Min(1, { message: 'Al menos 1 pregunta por página.' })
  @Max(50, { message: 'Máximo 50 preguntas por página.' })
  porPagina: number;

  @IsBoolean()
  revisarPreguntas: boolean;

  @IsBoolean()
  verResultados: boolean;

  @IsBoolean()
  aleatorio: boolean;
}

export class OpcionDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Ninguna opción puede quedar vacía.' })
  @MaxLength(250, { message: 'Cada opción puede tener hasta 250 caracteres.' })
  texto: string;

  @IsBoolean()
  correcta: boolean;
}

export class PreguntaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el enunciado de la pregunta.' })
  @MaxLength(5000, { message: 'El enunciado es demasiado largo.' })
  enunciado: string;

  @IsIn(TIPOS_PREGUNTA, { message: 'Elige el tipo de pregunta.' })
  tipo: string;

  @Type(() => Number)
  @IsInt({ message: 'El puntaje debe ser un número entero.' })
  @Min(1, { message: 'El puntaje mínimo es 1.' })
  @Max(100, { message: 'El puntaje máximo es 100.' })
  puntaje: number;

  @IsArray()
  @ArrayMinSize(2, { message: 'La pregunta necesita al menos 2 opciones.' })
  @ArrayMaxSize(10, { message: 'Máximo 10 opciones por pregunta.' })
  @ValidateNested({ each: true })
  @Type(() => OpcionDto)
  opciones: OpcionDto[];
}

export class NotaIntentoDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La nota debe ser un número.' })
  @Min(0, { message: 'La nota no puede ser negativa.' })
  @Max(100, { message: 'La nota es demasiado alta.' })
  nota: number;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'El comentario puede tener hasta 250 caracteres.' })
  comentario?: string;
}

export class RespuestaDto {
  @Type(() => Number)
  @IsInt()
  idPregunta: number;

  @IsArray()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  @Type(() => Number)
  respuestas: number[];
}

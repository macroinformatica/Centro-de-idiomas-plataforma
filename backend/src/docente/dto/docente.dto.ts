import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
const HORA = /^\d{2}:\d{2}$/;
const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const vacioANulo = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : typeof value === 'string' ? value.trim() : value;

// ───── Asistencia ─────
export const ESTADOS_ASISTENCIA = ['ASISTENCIA', 'TARDANZA', 'FALTA', 'JUSTIFICACIÓN'] as const;

export class DetalleAsistenciaDto {
  @Type(() => Number)
  @IsInt()
  idEstudiante: number;

  @IsIn(ESTADOS_ASISTENCIA, { message: 'Estado de asistencia no válido.' })
  estado: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250)
  observacion?: string;
}

export class AsistenciaDto {
  @Matches(FECHA, { message: 'Elige la fecha de la clase.' })
  fecha: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250)
  observacion?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'No hay alumnos en este módulo.' })
  @ValidateNested({ each: true })
  @Type(() => DetalleAsistenciaDto)
  detalles: DetalleAsistenciaDto[];
}

// ───── Notas ─────
// Nota en escala vigesimal (0 a 20)
const nota = (campo: string) => ({ message: `${campo}: escribe una nota de 0 a 20.` });

export class NotaAlumnoDto {
  @Type(() => Number)
  @IsInt()
  idModulo: number;

  // [subnota1, subnota2, subnota3] o null si aún no tiene esa nota
  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsNumber({ maxDecimalPlaces: 2 }, { each: true, ...nota('Nota 1') })
  @Min(0, { each: true, ...nota('Nota 1') })
  @Max(20, { each: true, ...nota('Nota 1') })
  nota1?: number[] | null;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsNumber({ maxDecimalPlaces: 2 }, { each: true, ...nota('Nota 2') })
  @Min(0, { each: true, ...nota('Nota 2') })
  @Max(20, { each: true, ...nota('Nota 2') })
  nota2?: number[] | null;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @IsNumber({ maxDecimalPlaces: 2 }, { each: true, ...nota('Nota 3') })
  @Min(0, { each: true, ...nota('Nota 3') })
  @Max(20, { each: true, ...nota('Nota 3') })
  nota3?: number[] | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, nota('Examen'))
  @Min(0, nota('Examen'))
  @Max(20, nota('Examen'))
  notaExamen?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, nota('Recuperación'))
  @Min(0, nota('Recuperación'))
  @Max(20, nota('Recuperación'))
  notaRecuperacion?: number | null;
}

export class NotasModuloDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NotaAlumnoDto)
  notas: NotaAlumnoDto[];
}

// ───── Lecciones y tareas ─────
export class LeccionDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre de la lección.' })
  @MaxLength(91, { message: 'El nombre no puede pasar de 91 caracteres.' })
  nombreLeccion: string;
}

// Llega como formulario (multipart) porque puede traer archivo
export class TareaDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el título de la tarea.' })
  @MaxLength(91, { message: 'El título no puede pasar de 91 caracteres.' })
  titulo: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'Las indicaciones no pueden pasar de 250 caracteres.' })
  descripcion?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(FECHA, { message: 'La fecha de inicio no es válida.' })
  fechaInicio?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(HORA, { message: 'La hora de inicio no es válida.' })
  horaInicio?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(FECHA, { message: 'La fecha límite no es válida.' })
  fechaFin?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @Matches(HORA, { message: 'La hora límite no es válida.' })
  horaFin?: string;

  // ARCHIVO = el alumno sube PDF o Word · AUDIO = el alumno graba su voz (tarea oral)
  @Transform(vacioANulo)
  @IsOptional()
  @IsIn(['ARCHIVO', 'AUDIO'], { message: 'Elige cómo responderá el alumno: archivo o audio.' })
  respuesta?: 'ARCHIVO' | 'AUDIO';

  // Entrega tardía: días extra después de la fecha límite (0 = no se acepta) y puntos que se descuentan
  @Transform(vacioANulo)
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Los días de entrega tardía deben ser un número entero.' })
  @Min(0)
  @Max(30, { message: 'Se pueden aceptar entregas tardías hasta 30 días después.' })
  diasTarde?: number;

  @Transform(vacioANulo)
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'El descuento puede tener un decimal, por ejemplo 2.5.' })
  @Min(0)
  @Max(20, { message: 'El descuento no puede pasar de 20 puntos.' })
  descuentoTarde?: number;

  // Rúbrica en JSON: [{"nombre":"Pronunciación","puntaje":5}, …]  ("[]" = sin rúbrica)
  @IsOptional()
  @IsString()
  @MaxLength(6000)
  rubrica?: string;
}

// Calificar: nota directa, o los puntos de cada criterio si la tarea tiene rúbrica.
// Llega como formulario (puede traer el comentario de voz en el campo "audio").
export class RevisionDto {
  @Transform(vacioANulo)
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 1 }, { message: 'La nota puede tener un decimal, por ejemplo 15.5.' })
  @Min(0, { message: 'La nota mínima es 0.' })
  @Max(20, { message: 'La nota máxima es 20.' })
  nota?: number;

  // JSON: [{"idCriterio":3,"puntos":4.5}, …]
  @IsOptional()
  @IsString()
  @MaxLength(3000)
  criterios?: string;

  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'El comentario puede tener hasta 250 caracteres.' })
  comentarioDocente?: string;

  // "true" para borrar el comentario de voz anterior
  @IsOptional()
  @IsIn(['true', 'false'])
  quitarAudio?: string;
}

// Devolver para corregir: qué debe arreglar el alumno (texto y/o audio)
export class DevolverDto {
  @Transform(vacioANulo)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'El comentario puede tener hasta 250 caracteres.' })
  comentarioDocente?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  quitarAudio?: string;
}

export class BuscarDto {
  @IsOptional()
  @IsString()
  buscar?: string;
}

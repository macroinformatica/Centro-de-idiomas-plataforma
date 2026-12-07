import { Transform, Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

// Datos del grupo (como tu GrupoRequest de Laravel)
export class GrupoDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Escribe el nombre del grupo, por ejemplo "2024 LU-MI-VI noche".' })
  @MaxLength(60, { message: 'El nombre del grupo no puede pasar de 60 caracteres.' })
  nombreGrupo: string;

  @Type(() => Number)
  @IsInt({ message: 'Elige un curso.' })
  @Min(1, { message: 'Elige un curso.' })
  idCurso: number;

  @Type(() => Number)
  @IsInt({ message: 'Elige un docente.' })
  @Min(1, { message: 'Elige un docente.' })
  idDocente: number;
}

// Filtros del listado: /api/grupos?buscar=basico&idDocente=3&pagina=1
export class ListarGruposDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  idDocente?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

// Rango de fechas de la asistencia: ?desde=2026-10-01&hasta=2026-10-31
export class RangoFechasDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha "desde" no es válida.' })
  desde?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha "hasta" no es válida.' })
  hasta?: string;
}

import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

// Datos para matricular (como tu MatriculaRequest de Laravel)
export class MatriculaDto {
  @Type(() => Number)
  @IsInt({ message: 'Falta el estudiante.' })
  @Min(1)
  idEstudiante: number;

  @Type(() => Number)
  @IsInt({ message: 'Elige un curso.' })
  @Min(1, { message: 'Elige un curso.' })
  idCurso: number;

  @Type(() => Number)
  @IsInt({ message: 'Elige un grupo.' })
  @Min(1, { message: 'Elige un grupo.' })
  idGrupo: number;
}

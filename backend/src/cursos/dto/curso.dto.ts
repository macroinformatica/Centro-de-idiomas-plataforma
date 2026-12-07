import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

// Datos para crear o editar un curso (como tu CursoRequest de Laravel)
export class CursoDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del curso es obligatorio.' })
  @MaxLength(250, { message: 'El nombre no puede pasar de 250 caracteres.' })
  nomCur: string;
}

// Filtros del listado: /api/cursos?buscar=ingles&pagina=2
export class ListarCursosDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

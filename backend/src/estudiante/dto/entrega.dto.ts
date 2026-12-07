import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

// Comentario que acompaña la tarea (el archivo llega aparte, en el campo "archivo")
export class EntregaDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'El comentario puede tener hasta 250 caracteres.' })
  comentario?: string;
}

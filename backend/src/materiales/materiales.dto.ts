import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const vacio = ({ value }: { value: unknown }) => (typeof value === 'string' && value.trim() === '' ? undefined : recortar({ value }));
// En formularios con archivo todo llega como texto: "true" / "false"
const booleano = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

// Material del curso: un archivo (campo "archivo") o un enlace
export class MaterialDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'Escribe el título del material.' })
  @MaxLength(120, { message: 'El título puede tener hasta 120 caracteres.' })
  titulo: string;

  @Transform(vacio)
  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'La descripción puede tener hasta 250 caracteres.' })
  descripcion?: string;

  @IsIn(['ARCHIVO', 'ENLACE'], { message: 'Elige si compartes un archivo o un enlace.' })
  tipo: 'ARCHIVO' | 'ENLACE';

  @Transform(vacio)
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'El enlace debe empezar con https:// (por ejemplo, de YouTube o Google Drive).' })
  @MaxLength(500, { message: 'El enlace es demasiado largo.' })
  enlace?: string;

  @Transform(booleano)
  @IsOptional()
  @IsBoolean()
  visible?: boolean;
}

export class VisibleDto {
  @IsBoolean({ message: 'Indica si el material se muestra o no.' })
  visible: boolean;
}

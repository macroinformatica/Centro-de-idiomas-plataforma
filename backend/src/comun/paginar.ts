import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

// Filtros comunes de los listados: ?buscar=texto&pagina=2
export class ListarDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

export const POR_PAGINA = 15;

// Convierte el error de llave foránea (P2003) en un mensaje entendible
export async function eliminarConAviso(eliminar: () => Promise<unknown>, mensaje: string) {
  try {
    await eliminar();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictException(mensaje);
    }
    throw error;
  }
}

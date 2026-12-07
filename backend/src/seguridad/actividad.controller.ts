import { Controller, Get, Query } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { Roles } from '../auth/roles.js';
import { ActividadService } from './actividad.service.js';

const vacio = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

class ActividadQuery {
  @IsOptional()
  @IsString()
  buscar?: string;

  @Transform(vacio)
  @IsOptional()
  @IsIn(['ADMINISTRADOR', 'DOCENTE', 'ESTUDIANTE', 'PÚBLICO'])
  rol?: string;

  @Transform(vacio)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  desde?: string;

  @Transform(vacio)
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  hasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;
}

// GET /api/actividad → historial (solo el cargo Administrador)
@Roles('ADMINISTRADOR')
@Controller('actividad')
export class ActividadController {
  constructor(private readonly actividad: ActividadService) {}

  @Get()
  listar(@Query() q: ActividadQuery) {
    return this.actividad.listar(q);
  }
}

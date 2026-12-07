import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { Roles } from '../auth/roles.js';
import { AcademicoService } from './academico.service.js';

export class ModuloDto {
  @Type(() => Number)
  @IsInt({ message: 'Elige el número de módulo.' })
  @Min(1, { message: 'El módulo mínimo es 1.' })
  @Max(24, { message: 'El módulo máximo es 24.' })
  nroModulo: number;

  @Type(() => Number)
  @IsInt({ message: 'Elige un grupo.' })
  idGrupo: number;
}

// Notas y módulos de una matrícula (index_modulo / store / update / destroy_modulo de Laravel)
@Roles('ADMINISTRADOR')
@Controller()
export class AcademicoController {
  constructor(private readonly academico: AcademicoService) {}

  @Get('matriculas/:id/academico')
  ver(@Param('id', ParseIntPipe) id: number) {
    return this.academico.ver(id);
  }

  @Post('matriculas/:id/modulos')
  agregar(@Param('id', ParseIntPipe) id: number, @Body() dto: ModuloDto) {
    return this.academico.agregar(id, dto);
  }

  @Patch('modulos/:id')
  cambiar(@Param('id', ParseIntPipe) id: number, @Body() dto: ModuloDto) {
    return this.academico.cambiar(id, dto);
  }

  @Delete('modulos/:id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.academico.eliminar(id);
  }
}

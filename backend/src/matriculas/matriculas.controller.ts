import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { MatriculasService } from './matriculas.service.js';
import { MatriculaDto } from './dto/matricula.dto.js';

@Roles('ADMINISTRADOR')
@Controller()
export class MatriculasController {
  constructor(private readonly matriculasService: MatriculasService) {}

  // GET /api/estudiantes/6/ficha  → datos del estudiante + sus matrículas
  @Get('estudiantes/:id/ficha')
  ficha(@Param('id', ParseIntPipe) id: number) {
    return this.matriculasService.fichaDeEstudiante(id);
  }

  // POST /api/matriculas  { idEstudiante, idCurso, idGrupo }
  @Post('matriculas')
  crear(@Body() dto: MatriculaDto, @UsuarioActual() usuario: UsuarioSesion) {
    return this.matriculasService.crear(dto, usuario.id);
  }

  // DELETE /api/matriculas/21
  @Delete('matriculas/:id')
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.matriculasService.eliminar(id);
  }
}

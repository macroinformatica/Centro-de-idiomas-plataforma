import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/roles.js';
import { CursosService } from './cursos.service.js';
import { CursoDto, ListarCursosDto } from './dto/curso.dto.js';

// Solo el administrador puede gestionar cursos
@Roles('ADMINISTRADOR')
@Controller('cursos')
export class CursosController {
  constructor(private readonly cursosService: CursosService) {}

  @Get() // GET /api/cursos?buscar=&pagina=
  listar(@Query() filtros: ListarCursosDto) {
    return this.cursosService.listar(filtros);
  }

  @Get('opciones') // GET /api/cursos/opciones  → para selectores
  opciones() {
    return this.cursosService.opciones();
  }

  @Get(':id/grupos') // GET /api/cursos/6/grupos
  grupos(@Param('id', ParseIntPipe) id: number) {
    return this.cursosService.grupos(id);
  }

  @Get(':id') // GET /api/cursos/6
  ver(@Param('id', ParseIntPipe) id: number) {
    return this.cursosService.buscarPorId(id);
  }

  @Post() // POST /api/cursos
  crear(@Body() dto: CursoDto) {
    return this.cursosService.crear(dto);
  }

  @Patch(':id') // PATCH /api/cursos/6
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: CursoDto) {
    return this.cursosService.actualizar(id, dto);
  }

  @Delete(':id') // DELETE /api/cursos/6
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.cursosService.eliminar(id);
  }
}

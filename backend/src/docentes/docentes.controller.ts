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
import { DocentesService } from './docentes.service.js';
import { DocenteDto, ListarDocentesDto } from './dto/docente.dto.js';

// Solo el administrador gestiona docentes
@Roles('ADMINISTRADOR')
@Controller('docentes')
export class DocentesController {
  constructor(private readonly docentesService: DocentesService) {}

  @Get() // GET /api/docentes?buscar=&pagina=
  listar(@Query() filtros: ListarDocentesDto) {
    return this.docentesService.listar(filtros);
  }

  @Get('opciones') // GET /api/docentes/opciones  → para selectores
  opciones() {
    return this.docentesService.opciones();
  }

  @Get(':id') // GET /api/docentes/3
  ver(@Param('id', ParseIntPipe) id: number) {
    return this.docentesService.buscarPorId(id);
  }

  @Post() // POST /api/docentes
  crear(@Body() dto: DocenteDto) {
    return this.docentesService.crear(dto);
  }

  @Patch(':id') // PATCH /api/docentes/3
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: DocenteDto) {
    return this.docentesService.actualizar(id, dto);
  }

  @Delete(':id') // DELETE /api/docentes/3
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.docentesService.eliminar(id);
  }
}

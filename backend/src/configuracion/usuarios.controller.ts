import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { ListarDto } from '../comun/paginar.js';
import { UsuariosService } from './usuarios.service.js';
import { SerieDto, UsuarioDto } from './dto/configuracion.dto.js';

// Cuentas de administrador y sus series de comprobantes (Acceso → Usuarios)
@Roles('ADMINISTRADOR')
@Controller()
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get('usuarios')
  listar(@Query() filtros: ListarDto) {
    return this.usuarios.listar(filtros);
  }

  @Post('usuarios')
  crear(@Body() dto: UsuarioDto) {
    return this.usuarios.crear(dto);
  }

  @Patch('usuarios/:id')
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UsuarioDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.usuarios.actualizar(id, dto, yo.id);
  }

  // PATCH /api/usuarios/7/estado  → activa o desactiva
  @Patch('usuarios/:id/estado')
  cambiarEstado(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.usuarios.cambiarEstado(id, yo.id);
  }

  @Delete('usuarios/:id')
  eliminar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.usuarios.eliminar(id, yo.id);
  }

  // POST /api/usuarios/7/series  { idTipoDoc: "03", nombre: "B003" }
  @Post('usuarios/:id/series')
  agregarSerie(@Param('id', ParseIntPipe) id: number, @Body() dto: SerieDto) {
    return this.usuarios.agregarSerie(id, dto);
  }

  @Delete('series/:id')
  quitarSerie(@Param('id', ParseIntPipe) id: number) {
    return this.usuarios.quitarSerie(id);
  }
}

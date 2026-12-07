import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { opcionesMaterial } from '../docente/archivos.js';
import { MaterialDto, VisibleDto } from './materiales.dto.js';
import { MaterialesService } from './materiales.service.js';

// /api/docente/... → el docente comparte material en su grupo
@Roles('DOCENTE')
@Controller('docente')
export class DocenteMaterialesController {
  constructor(private readonly materiales: MaterialesService) {}

  @Get('grupos/:id/modulos/:nro/materiales')
  listar(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.materiales.listarDocente(id, nro, yo.id);
  }

  @Post('grupos/:id/modulos/:nro/materiales')
  @UseInterceptors(FileInterceptor('archivo', opcionesMaterial()))
  crear(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Body() dto: MaterialDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.materiales.crear(id, nro, dto, archivo, yo.id);
  }

  @Patch('materiales/:id')
  @UseInterceptors(FileInterceptor('archivo', opcionesMaterial()))
  editar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MaterialDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.materiales.editar(id, dto, archivo, yo.id);
  }

  @Patch('materiales/:id/visible')
  visible(@Param('id', ParseIntPipe) id: number, @Body() dto: VisibleDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.materiales.cambiarVisible(id, dto.visible, yo.id);
  }

  @Delete('materiales/:id')
  eliminar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.materiales.eliminar(id, yo.id);
  }
}

// /api/estudiante/... → el alumno ve el material visible de su módulo
@Roles('ESTUDIANTE')
@Controller('estudiante')
export class EstudianteMaterialesController {
  constructor(private readonly materiales: MaterialesService) {}

  @Get('grupos/:id/modulos/:nro/materiales')
  listar(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.materiales.listarEstudiante(id, nro, yo.id);
  }
}

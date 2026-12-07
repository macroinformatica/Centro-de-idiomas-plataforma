import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { opcionesEntrega } from '../docente/archivos.js';
import { EntregaDto } from './dto/entrega.dto.js';
import { EstudianteService } from './estudiante.service.js';

// Todo lo del estudiante vive en /api/estudiante/...  (solo rol ESTUDIANTE)
@Roles('ESTUDIANTE')
@Controller('estudiante')
export class EstudianteController {
  constructor(private readonly estudiante: EstudianteService) {}

  @Get('grupos')
  grupos(@UsuarioActual() yo: UsuarioSesion) {
    return this.estudiante.misGrupos(yo.id);
  }

  @Get('grupos/:id/modulos/:nro')
  modulo(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.estudiante.modulo(yo.id, id, nro);
  }

  @Get('grupos/:id/modulos/:nro/tareas')
  tareas(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.estudiante.tareas(yo.id, id, nro);
  }

  @Get('tareas/:id')
  tarea(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.estudiante.tarea(yo.id, id);
  }

  // Formulario con "archivo" (PDF o Word hasta 2 MB, o el audio grabado si la tarea es oral) y "comentario" opcional
  @Post('tareas/:id/entrega')
  @UseInterceptors(FileInterceptor('archivo', opcionesEntrega()))
  entregar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EntregaDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.estudiante.entregar(yo.id, id, archivo, dto.comentario);
  }

  @Put('tareas/:id/entrega')
  @UseInterceptors(FileInterceptor('archivo', opcionesEntrega()))
  reemplazar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EntregaDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.estudiante.reemplazar(yo.id, id, archivo, dto.comentario);
  }
}

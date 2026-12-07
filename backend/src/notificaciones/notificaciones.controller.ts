import { Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { NotificacionesService } from './notificaciones.service.js';

// /api/notificaciones → la campana de avisos de alumnos y docentes
@Roles('ESTUDIANTE', 'DOCENTE')
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly avisos: NotificacionesService) {}

  @Get()
  listar(@UsuarioActual() yo: UsuarioSesion) {
    return this.avisos.listar(yo.rol, yo.id);
  }

  @Patch(':id/leida')
  leer(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.avisos.leer(id, yo.rol, yo.id);
  }

  @Post('leer-todas')
  leerTodas(@UsuarioActual() yo: UsuarioSesion) {
    return this.avisos.leerTodas(yo.rol, yo.id);
  }
}

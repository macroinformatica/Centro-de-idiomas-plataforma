import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { PermitirSinCambiarClave, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { PerfilService } from './perfil.service.js';
import { CambiarClaveDto, PerfilDto } from './dto/configuracion.dto.js';

// Mi perfil: disponible para administradores, docentes y estudiantes
@Controller('perfil')
export class PerfilController {
  constructor(private readonly perfil: PerfilService) {}

  @Get()
  obtener(@UsuarioActual() usuario: UsuarioSesion) {
    return this.perfil.obtener(usuario);
  }

  @Patch()
  actualizar(@UsuarioActual() usuario: UsuarioSesion, @Body() dto: PerfilDto) {
    return this.perfil.actualizar(usuario, dto);
  }

  // POST /api/perfil/clave  { actual, nueva }
  @PermitirSinCambiarClave()
  @Post('clave')
  cambiarClave(@UsuarioActual() usuario: UsuarioSesion, @Body() dto: CambiarClaveDto) {
    return this.perfil.cambiarClave(usuario, dto);
  }
}

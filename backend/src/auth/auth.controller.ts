import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { PermitirSinCambiarClave, Publico, UsuarioActual } from './roles.js';
import { Limite } from '../seguridad/limite.js';

// Máximo 30 intentos de ingreso cada 15 minutos desde una misma conexión
const limiteLogin = new Limite(30, 15);
import type { UsuarioSesion } from './roles.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // POST /api/auth/login
  @Publico()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Ip() ip: string) {
    limiteLogin.revisar(ip);
    return this.authService.login(dto.nroDoc.trim(), dto.password);
  }

  // GET /api/auth/perfil  → quién soy (sirve para revisar que el token sigue vigente)
  @PermitirSinCambiarClave()
  @Get('perfil')
  perfil(@UsuarioActual() usuario: UsuarioSesion) {
    return usuario;
  }
}

import { Body, Controller, Get, HttpCode, Ip, Param, ParseIntPipe, Post } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Publico, Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { RecuperarService } from './recuperar.service.js';
import { Limite } from './limite.js';

class PedirDto {
  @IsString()
  @IsNotEmpty({ message: 'Ingresa tu número de documento.' })
  @MaxLength(15)
  nroDoc: string;
}

class RestablecerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token: string;

  @IsString()
  @IsNotEmpty({ message: 'Escribe tu nueva contraseña.' })
  @MaxLength(72, { message: 'La contraseña puede tener hasta 72 caracteres.' })
  nueva: string;
}

const limiteCorreo = new Limite(5, 15);
const limiteEnlace = new Limite(30, 15);

// Recuperar contraseña (público)
@Publico()
@Controller('auth')
export class RecuperarController {
  constructor(private readonly recuperar: RecuperarService) {}

  // POST /api/auth/recuperar { nroDoc }
  @Post('recuperar')
  @HttpCode(200)
  pedir(@Body() dto: PedirDto, @Ip() ip: string) {
    limiteCorreo.revisar(ip);
    return this.recuperar.pedirPorCorreo(dto.nroDoc.trim());
  }

  @Get('restablecer/:token')
  validar(@Param('token') token: string, @Ip() ip: string) {
    limiteEnlace.revisar(ip);
    return this.recuperar.validar(token);
  }

  @Post('restablecer')
  @HttpCode(200)
  restablecer(@Body() dto: RestablecerDto, @Ip() ip: string) {
    limiteEnlace.revisar(ip);
    return this.recuperar.restablecer(dto.token, dto.nueva);
  }
}

// Secretaría genera un enlace para que la persona cree su nueva contraseña
// (sirve también para desbloquear una cuenta). Se puede mandar por WhatsApp.
@Roles('ADMINISTRADOR')
@Controller()
export class EnlacesClaveController {
  constructor(private readonly recuperar: RecuperarService) {}

  @Post('estudiantes/:id/enlace-clave')
  estudiante(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.recuperar.crearEnlace('ESTUDIANTE', id, yo.id);
  }

  @Post('docentes/:id/enlace-clave')
  docente(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.recuperar.crearEnlace('DOCENTE', id, yo.id);
  }

  @Post('usuarios/:id/enlace-clave')
  usuario(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.recuperar.crearEnlace('ADMINISTRADOR', id, yo.id);
  }
}

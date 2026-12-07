import { Body, Controller, Get, Put, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Publico, Roles } from '../auth/roles.js';
import { AjustesService, opcionesLogo } from './ajustes.service.js';
import { AjustesDto } from './dto/configuracion.dto.js';

@Controller('ajustes')
export class AjustesController {
  constructor(private readonly ajustes: AjustesService) {}

  // GET /api/ajustes/publico  → nombre y logo para el login y el menú (sin iniciar sesión)
  @Publico()
  @Get('publico')
  publico() {
    return this.ajustes.publico();
  }

  // GET /api/ajustes  → todos los datos de la empresa
  @Roles('ADMINISTRADOR')
  @Get()
  obtener() {
    return this.ajustes.obtener();
  }

  // PUT /api/ajustes  (formulario con campo "logo" opcional)
  @Roles('ADMINISTRADOR')
  @Put()
  @UseInterceptors(FileInterceptor('logo', opcionesLogo))
  guardar(@Body() dto: AjustesDto, @UploadedFile() logo?: Express.Multer.File) {
    return this.ajustes.guardar(dto, logo?.filename);
  }
}

import { Module } from '@nestjs/common';
import { CatalogosController } from './catalogos.controller.js';
import { CatalogosService } from './catalogos.service.js';
import { AjustesController } from './ajustes.controller.js';
import { AjustesService } from './ajustes.service.js';
import { UsuariosController } from './usuarios.controller.js';
import { UsuariosService } from './usuarios.service.js';
import { PerfilController } from './perfil.controller.js';
import { PerfilService } from './perfil.service.js';

// Productos, formas de pago, descuentos, usuarios, ajustes y mi perfil
@Module({
  controllers: [CatalogosController, AjustesController, UsuariosController, PerfilController],
  providers: [CatalogosService, AjustesService, UsuariosService, PerfilService],
})
export class ConfiguracionModule {}

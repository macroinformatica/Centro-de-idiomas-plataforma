import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ActividadController } from './actividad.controller.js';
import { ActividadInterceptor } from './actividad.interceptor.js';
import { ActividadService } from './actividad.service.js';
import { CorreoService } from './correo.service.js';
import { CuentasService } from './cuentas.service.js';
import { RecuperarService } from './recuperar.service.js';
import { EnlacesClaveController, RecuperarController } from './seguridad.controller.js';

// Global: CuentasService se usa en el login, el perfil, docentes, estudiantes y usuarios
@Global()
@Module({
  controllers: [RecuperarController, EnlacesClaveController, ActividadController],
  providers: [
    CuentasService,
    CorreoService,
    RecuperarService,
    ActividadService,
    // Anota en el historial cada acción que cambia datos
    { provide: APP_INTERCEPTOR, useClass: ActividadInterceptor },
  ],
  exports: [CuentasService, CorreoService],
})
export class SeguridadModule {}

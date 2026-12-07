import { Controller, Get } from '@nestjs/common';
import { UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { PanelService } from './panel.service.js';

// GET /api/panel → los números de inicio según quién entró
@Controller('panel')
export class PanelController {
  constructor(private readonly panel: PanelService) {}

  @Get()
  async inicio(@UsuarioActual() yo: UsuarioSesion) {
    if (yo.rol === 'ADMINISTRADOR') return { rol: yo.rol, datos: await this.panel.administrador() };
    if (yo.rol === 'DOCENTE') return { rol: yo.rol, datos: await this.panel.docenteInicio(yo.id) };
    return { rol: yo.rol, datos: await this.panel.estudianteInicio(yo.id) };
  }
}

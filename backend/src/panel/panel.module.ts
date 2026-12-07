import { Module } from '@nestjs/common';
import { DocenteModule } from '../docente/docente.module.js';
import { CuestionariosModule } from '../cuestionarios/cuestionarios.module.js';
import { PanelController } from './panel.controller.js';
import { PanelService } from './panel.service.js';

@Module({
  imports: [DocenteModule, CuestionariosModule],
  controllers: [PanelController],
  providers: [PanelService],
})
export class PanelModule {}

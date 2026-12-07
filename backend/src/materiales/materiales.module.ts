import { Module } from '@nestjs/common';
import { DocenteModule } from '../docente/docente.module.js';
import { EstudianteModule } from '../estudiante/estudiante.module.js';
import { DocenteMaterialesController, EstudianteMaterialesController } from './materiales.controller.js';
import { MaterialesService } from './materiales.service.js';

@Module({
  imports: [DocenteModule, EstudianteModule],
  controllers: [DocenteMaterialesController, EstudianteMaterialesController],
  providers: [MaterialesService],
})
export class MaterialesModule {}

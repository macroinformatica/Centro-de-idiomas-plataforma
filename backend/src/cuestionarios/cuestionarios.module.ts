import { Module } from '@nestjs/common';
import { DocenteModule } from '../docente/docente.module.js';
import { EstudianteModule } from '../estudiante/estudiante.module.js';
import { GruposModule } from '../grupos/grupos.module.js';
import { CalificadorService } from './calificador.service.js';
import { DocenteCuestionariosController, EstudianteCuestionariosController } from './cuestionarios.controller.js';
import { DocenteCuestionariosService } from './docente-cuestionarios.service.js';
import { EstudianteCuestionariosService } from './estudiante-cuestionarios.service.js';

@Module({
  imports: [DocenteModule, EstudianteModule, GruposModule],
  controllers: [DocenteCuestionariosController, EstudianteCuestionariosController],
  providers: [CalificadorService, DocenteCuestionariosService, EstudianteCuestionariosService],
  exports: [CalificadorService],
})
export class CuestionariosModule {}

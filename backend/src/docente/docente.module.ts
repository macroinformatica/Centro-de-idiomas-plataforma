import { Module } from '@nestjs/common';
import { GruposModule } from '../grupos/grupos.module.js';
import { DocenteController } from './docente.controller.js';
import { DocenteService } from './docente.service.js';

@Module({
  imports: [GruposModule],
  controllers: [DocenteController],
  providers: [DocenteService],
  exports: [DocenteService],
})
export class DocenteModule {}

import { Module } from '@nestjs/common';
import { FinanzasController } from './finanzas.controller.js';
import { FinanzasService } from './finanzas.service.js';
import { SunatService } from './sunat.service.js';

@Module({
  controllers: [FinanzasController],
  providers: [FinanzasService, SunatService],
  exports: [FinanzasService],
})
export class FinanzasModule {}

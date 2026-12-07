import { Module } from '@nestjs/common';
import { FinanzasModule } from '../finanzas/finanzas.module.js';
import { CobranzaController, MisPagosController } from './cobranza.controller.js';
import { CobranzaService } from './cobranza.service.js';

@Module({
  imports: [FinanzasModule],
  controllers: [CobranzaController, MisPagosController],
  providers: [CobranzaService],
})
export class CobranzaModule {}

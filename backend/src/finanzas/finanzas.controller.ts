import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { FinanzasService } from './finanzas.service.js';
import {
  AnularPagoDto,
  CreditoDto,
  ObservacionDto,
  PagoContadoDto,
  PagoCreditoDto,
} from './dto/finanzas.dto.js';

// Pagos, créditos y comprobantes. Solo el administrador.
@Roles('ADMINISTRADOR')
@Controller()
export class FinanzasController {
  constructor(private readonly finanzas: FinanzasService) {}

  // GET /api/finanzas/catalogos  → productos, descuentos, formas de pago y mis series
  @Get('finanzas/catalogos')
  catalogos(@UsuarioActual() usuario: UsuarioSesion) {
    return this.finanzas.catalogos(usuario.id);
  }

  // GET /api/matriculas/21/finanzas  → créditos, pagos y saldo de la matrícula
  @Get('matriculas/:id/finanzas')
  resumen(@Param('id', ParseIntPipe) id: number) {
    return this.finanzas.resumenMatricula(id);
  }

  // POST /api/matriculas/21/pagos-contado
  @Post('matriculas/:id/pagos-contado')
  pagoContado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PagoContadoDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.finanzas.pagoAlContado(id, dto, usuario.id);
  }

  // POST /api/matriculas/21/creditos
  @Post('matriculas/:id/creditos')
  crearCredito(@Param('id', ParseIntPipe) id: number, @Body() dto: CreditoDto) {
    return this.finanzas.crearCredito(id, dto);
  }

  // GET /api/creditos/5  → cronograma, pagos y observaciones
  @Get('creditos/:id')
  credito(@Param('id', ParseIntPipe) id: number) {
    return this.finanzas.detalleCredito(id);
  }

  // POST /api/creditos/5/pagos
  @Post('creditos/:id/pagos')
  pagar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PagoCreditoDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.finanzas.pagarCredito(id, dto, usuario.id);
  }

  // POST /api/pagos/9/anular
  @Post('pagos/:id/anular')
  anular(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AnularPagoDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.finanzas.anularPago(id, dto, usuario.id);
  }

  // Observaciones del crédito
  @Post('creditos/:id/observaciones')
  crearObservacion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ObservacionDto,
    @UsuarioActual() usuario: UsuarioSesion,
  ) {
    return this.finanzas.crearObservacion(id, dto, usuario.id);
  }

  @Patch('observaciones/:id')
  actualizarObservacion(@Param('id', ParseIntPipe) id: number, @Body() dto: ObservacionDto) {
    return this.finanzas.actualizarObservacion(id, dto);
  }

  @Delete('observaciones/:id')
  eliminarObservacion(@Param('id', ParseIntPipe) id: number) {
    return this.finanzas.eliminarObservacion(id);
  }
}

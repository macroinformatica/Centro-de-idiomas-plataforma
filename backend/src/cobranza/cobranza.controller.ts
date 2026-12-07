import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, StreamableFile } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CobranzaService } from './cobranza.service.js';
import { crearExcelCaja } from './excel-caja.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const vacio = ({ value }: { value: unknown }) => (value === '' ? undefined : value);

class CobranzaQuery {
  @IsOptional()
  @IsIn(['vencidas', 'por-vencer'])
  ver?: 'vencidas' | 'por-vencer';

  @Transform(vacio)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  dias?: number;

  @IsOptional()
  @IsString()
  buscar?: string;
}

class CajaQuery {
  @Transform(vacio)
  @IsOptional()
  @Matches(FECHA, { message: 'Fecha "desde" no válida.' })
  desde?: string;

  @Transform(vacio)
  @IsOptional()
  @Matches(FECHA, { message: 'Fecha "hasta" no válida.' })
  hasta?: string;
}

class RecordatorioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  detalle: string;
}

// Administrador → /api/cobranza, /api/caja
@Roles('ADMINISTRADOR')
@Controller()
export class CobranzaController {
  constructor(
    private readonly cobranza: CobranzaService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('cobranza')
  lista(@Query() q: CobranzaQuery) {
    return q.ver === 'por-vencer' ? this.cobranza.porVencer(q.dias ?? 7, q.buscar) : this.cobranza.vencidas(q.buscar);
  }

  @Post('creditos/:id/recordatorio')
  recordatorio(@Param('id', ParseIntPipe) id: number, @Body() dto: RecordatorioDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.cobranza.registrarRecordatorio(id, dto.detalle, yo.id);
  }

  @Get('caja')
  caja(@Query() q: CajaQuery) {
    return this.cobranza.caja(q.desde, q.hasta);
  }

  @Get('caja/excel')
  async excel(@Query() q: CajaQuery) {
    const datos = await this.cobranza.caja(q.desde, q.hasta);
    const ajustes = await this.prisma.ajustes.findFirst();
    const archivo = await crearExcelCaja(datos, ajustes?.nombre ?? 'Centro de Idiomas');
    const nombre = datos.desde === datos.hasta ? `caja-${datos.desde}` : `caja-${datos.desde}-al-${datos.hasta}`;
    return new StreamableFile(archivo, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${nombre}.xlsx"`,
    });
  }
}

// Estudiante → /api/estudiante/pagos (su estado de cuenta)
@Roles('ESTUDIANTE')
@Controller('estudiante')
export class MisPagosController {
  constructor(private readonly cobranza: CobranzaService) {}

  @Get('pagos')
  misPagos(@UsuarioActual() yo: UsuarioSesion) {
    return this.cobranza.misPagos(yo.id);
  }
}

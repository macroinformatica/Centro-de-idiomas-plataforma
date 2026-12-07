import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Roles } from '../auth/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GruposService } from './grupos.service.js';
import { GrupoDto, ListarGruposDto, RangoFechasDto } from './dto/grupo.dto.js';
import { crearExcelAsistencia } from './excel-asistencia.js';

// Solo el administrador gestiona grupos
@Roles('ADMINISTRADOR')
@Controller('grupos')
export class GruposController {
  constructor(
    private readonly gruposService: GruposService,
    private readonly prisma: PrismaService,
  ) {}

  @Get() // GET /api/grupos?buscar=&idDocente=&pagina=
  listar(@Query() filtros: ListarGruposDto) {
    return this.gruposService.listar(filtros);
  }

  @Get(':id') // GET /api/grupos/12  → grupo + sus módulos
  detalle(@Param('id', ParseIntPipe) id: number) {
    return this.gruposService.detalle(id);
  }

  @Post() // POST /api/grupos
  crear(@Body() dto: GrupoDto) {
    return this.gruposService.crear(dto);
  }

  @Patch(':id') // PATCH /api/grupos/12
  actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: GrupoDto) {
    return this.gruposService.actualizar(id, dto);
  }

  @Delete(':id') // DELETE /api/grupos/12
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.gruposService.eliminar(id);
  }

  // GET /api/grupos/12/modulos/1?desde=2026-10-01&hasta=2026-10-31
  @Get(':id/modulos/:nro')
  asistencia(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Query() rango: RangoFechasDto,
  ) {
    return this.gruposService.asistencia(id, nro, rango);
  }

  // GET /api/grupos/12/modulos/1/excel?desde=...&hasta=...  → descarga .xlsx
  @Get(':id/modulos/:nro/excel')
  async excel(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Query() rango: RangoFechasDto,
  ) {
    const datos = await this.gruposService.asistencia(id, nro, rango);
    const ajustes = await this.prisma.ajustes.findFirst();
    const archivo = await crearExcelAsistencia({ ...datos, empresa: ajustes?.nombre ?? 'Centro de Idiomas' });
    const nombre = `asistencia-${datos.grupo.nombreGrupo}-modulo-${nro}`
      .normalize('NFD')
      .replace(/[^\w-]+/g, '-')
      .replace(/-+/g, '-');

    return new StreamableFile(archivo, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${nombre}.xlsx"`,
    });
  }
}

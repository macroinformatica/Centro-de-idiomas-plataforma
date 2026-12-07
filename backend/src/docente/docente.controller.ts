import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RangoFechasDto } from '../grupos/dto/grupo.dto.js';
import { crearExcelAsistencia } from '../grupos/excel-asistencia.js';
import { DocenteService } from './docente.service.js';
import { opcionesTarea, opcionesVoz } from './archivos.js';
import {
  AsistenciaDto,
  BuscarDto,
  DevolverDto,
  LeccionDto,
  NotasModuloDto,
  RevisionDto,
  TareaDto,
} from './dto/docente.dto.js';

// Todo lo del docente vive en /api/docente/...  (solo rol DOCENTE)
@Roles('DOCENTE')
@Controller('docente')
export class DocenteController {
  constructor(
    private readonly docente: DocenteService,
    private readonly prisma: PrismaService,
  ) {}

  // ───── Grupos ─────
  @Get('grupos')
  misGrupos(@UsuarioActual() yo: UsuarioSesion, @Query() q: BuscarDto) {
    return this.docente.misGrupos(yo.id, q.buscar);
  }

  @Get('grupos/:id')
  grupo(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.detalleGrupo(id, yo.id);
  }

  // ───── Notas ─────
  @Get('grupos/:id/modulos/:nro/notas')
  notas(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.notas(id, nro, yo.id);
  }

  @Put('grupos/:id/modulos/:nro/notas')
  guardarNotas(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Body() dto: NotasModuloDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    return this.docente.guardarNotas(id, nro, dto, yo.id);
  }

  // ───── Asistencia ─────
  @Get('grupos/:id/modulos/:nro/asistencia')
  asistencia(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Query() rango: RangoFechasDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    return this.docente.verAsistencia(id, nro, rango, yo.id);
  }

  @Get('grupos/:id/modulos/:nro/asistencia/excel')
  async excel(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Query() rango: RangoFechasDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    const datos = await this.docente.verAsistencia(id, nro, rango, yo.id);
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

  @Post('grupos/:id/modulos/:nro/asistencia')
  crearAsistencia(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Body() dto: AsistenciaDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    return this.docente.crearAsistencia(id, nro, dto, yo.id);
  }

  @Get('asistencias/:id')
  obtenerAsistencia(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.obtenerAsistencia(id, yo.id);
  }

  @Put('asistencias/:id')
  actualizarAsistencia(@Param('id', ParseIntPipe) id: number, @Body() dto: AsistenciaDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.actualizarAsistencia(id, dto, yo.id);
  }

  @Delete('asistencias/:id')
  eliminarAsistencia(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.eliminarAsistencia(id, yo.id);
  }

  // ───── Lecciones ─────
  @Get('grupos/:id/modulos/:nro/lecciones')
  lecciones(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.lecciones(id, nro, yo.id);
  }

  @Post('grupos/:id/modulos/:nro/lecciones')
  crearLeccion(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Body() dto: LeccionDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    return this.docente.crearLeccion(id, nro, dto, yo.id);
  }

  @Patch('lecciones/:id')
  editarLeccion(@Param('id', ParseIntPipe) id: number, @Body() dto: LeccionDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.editarLeccion(id, dto, yo.id);
  }

  @Delete('lecciones/:id')
  eliminarLeccion(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.eliminarLeccion(id, yo.id);
  }

  // ───── Tareas (formulario con campo "archivo" opcional) ─────
  @Post('lecciones/:id/tareas')
  @UseInterceptors(FileInterceptor('archivo', opcionesTarea()))
  crearTarea(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TareaDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.docente.crearTarea(id, dto, archivo?.filename, yo.id);
  }

  @Get('tareas/:id')
  tarea(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.detalleTarea(id, yo.id);
  }

  @Patch('tareas/:id')
  @UseInterceptors(FileInterceptor('archivo', opcionesTarea()))
  editarTarea(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TareaDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() archivo?: Express.Multer.File,
  ) {
    return this.docente.editarTarea(id, dto, archivo?.filename, yo.id);
  }

  @Delete('tareas/:id')
  eliminarTarea(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.eliminarTarea(id, yo.id);
  }

  // ───── Revisión de entregas ─────
  // Formulario: nota o criterios (rúbrica), comentarioDocente y, si hay, el comentario de voz en "audio"
  @Put('entregas/:id/revision')
  @UseInterceptors(FileInterceptor('audio', opcionesVoz()))
  revisar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevisionDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() audio?: Express.Multer.File,
  ) {
    return this.docente.revisar(id, dto, audio?.filename, yo.id);
  }

  @Post('entregas/:id/devolver')
  @UseInterceptors(FileInterceptor('audio', opcionesVoz()))
  devolver(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DevolverDto,
    @UsuarioActual() yo: UsuarioSesion,
    @UploadedFile() audio?: Express.Multer.File,
  ) {
    return this.docente.devolver(id, dto, audio?.filename, yo.id);
  }

  @Get('tareas/:id/entregas.zip')
  async zip(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    const { contenido, nombre } = await this.docente.zipEntregas(id, yo.id);
    return new StreamableFile(contenido, { type: 'application/zip', disposition: `attachment; filename="${nombre}"` });
  }

  @Delete('entregas/:id/revision')
  quitarRevision(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.docente.quitarRevision(id, yo.id);
  }
}

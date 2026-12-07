import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { LeccionDto } from '../docente/dto/docente.dto.js';
import { CuestionarioDto, NotaIntentoDto, PreguntaDto, RespuestaDto } from './cuestionarios.dto.js';
import { DocenteCuestionariosService } from './docente-cuestionarios.service.js';
import { EstudianteCuestionariosService } from './estudiante-cuestionarios.service.js';

// Docente → /api/docente/... (exámenes de sus grupos)
@Roles('DOCENTE')
@Controller('docente')
export class DocenteCuestionariosController {
  constructor(private readonly servicio: DocenteCuestionariosService) {}

  @Get('grupos/:id/modulos/:nro/examenes')
  listar(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.listar(id, nro, yo.id);
  }

  @Post('grupos/:id/modulos/:nro/lecciones-examen')
  crearLeccion(
    @Param('id', ParseIntPipe) id: number,
    @Param('nro', ParseIntPipe) nro: number,
    @Body() dto: LeccionDto,
    @UsuarioActual() yo: UsuarioSesion,
  ) {
    return this.servicio.crearLeccion(id, nro, dto, yo.id);
  }

  @Post('lecciones/:id/cuestionarios')
  crear(@Param('id', ParseIntPipe) id: number, @Body() dto: CuestionarioDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.crear(id, dto, yo.id);
  }

  @Get('cuestionarios/:id')
  detalle(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.detalle(id, yo.id);
  }

  @Patch('cuestionarios/:id')
  editar(@Param('id', ParseIntPipe) id: number, @Body() dto: CuestionarioDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.editar(id, dto, yo.id);
  }

  @Delete('cuestionarios/:id')
  eliminar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.eliminar(id, yo.id);
  }

  @Post('cuestionarios/:id/pasar-notas')
  pasarNotas(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.pasarNotas(id, yo.id);
  }

  @Post('cuestionarios/:id/preguntas')
  crearPregunta(@Param('id', ParseIntPipe) id: number, @Body() dto: PreguntaDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.crearPregunta(id, dto, yo.id);
  }

  @Put('preguntas/:id')
  editarPregunta(@Param('id', ParseIntPipe) id: number, @Body() dto: PreguntaDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.editarPregunta(id, dto, yo.id);
  }

  @Delete('preguntas/:id')
  eliminarPregunta(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.eliminarPregunta(id, yo.id);
  }

  @Get('intentos/:id')
  verIntento(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.verIntento(id, yo.id);
  }

  @Put('intentos/:id/nota')
  notaIntento(@Param('id', ParseIntPipe) id: number, @Body() dto: NotaIntentoDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.notaIntento(id, dto, yo.id);
  }

  @Delete('intentos/:id')
  eliminarIntento(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.eliminarIntento(id, yo.id);
  }
}

// Estudiante → /api/estudiante/... (dar sus exámenes)
@Roles('ESTUDIANTE')
@Controller('estudiante')
export class EstudianteCuestionariosController {
  constructor(private readonly servicio: EstudianteCuestionariosService) {}

  @Get('grupos/:id/modulos/:nro/examenes')
  listar(@Param('id', ParseIntPipe) id: number, @Param('nro', ParseIntPipe) nro: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.listar(yo.id, id, nro);
  }

  @Get('cuestionarios/:id')
  detalle(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.detalle(yo.id, id);
  }

  @Post('cuestionarios/:id/intentos')
  empezar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.empezar(yo.id, id);
  }

  @Get('intentos/:id')
  intento(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.intento(yo.id, id);
  }

  @Put('intentos/:id/respuestas')
  responder(@Param('id', ParseIntPipe) id: number, @Body() dto: RespuestaDto, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.responder(yo.id, id, dto);
  }

  @Post('intentos/:id/entregar')
  entregar(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    return this.servicio.entregar(yo.id, id);
  }
}

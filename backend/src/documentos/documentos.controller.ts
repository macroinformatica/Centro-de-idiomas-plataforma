import { Controller, Get, Param, ParseIntPipe, Query, StreamableFile } from '@nestjs/common';
import { Publico, Roles, UsuarioActual } from '../auth/roles.js';
import type { UsuarioSesion } from '../auth/roles.js';
import { DocumentosService } from './documentos.service.js';
import type { Archivo } from './documentos.service.js';

// "inline" = el navegador lo abre para ver o imprimir; también se puede descargar
const pdf = ({ pdf: contenido, nombre }: Archivo) =>
  new StreamableFile(contenido, { type: 'application/pdf', disposition: `inline; filename="${nombre}"` });
const formato = (f?: string) => (f === 'ticket' ? 'ticket' : 'a4');

// Administrador
@Roles('ADMINISTRADOR')
@Controller()
export class DocumentosController {
  constructor(private readonly documentos: DocumentosService) {}

  @Get('matriculas/:id/documentos')
  estado(@Param('id', ParseIntPipe) id: number) {
    return this.documentos.estadoDocumentos(id);
  }

  @Get('matriculas/:id/libreta.pdf')
  async libreta(@Param('id', ParseIntPipe) id: number) {
    return pdf(await this.documentos.libreta(id));
  }

  @Get('matriculas/:id/constancia.pdf')
  async constancia(@Param('id', ParseIntPipe) id: number) {
    return pdf(await this.documentos.constancia(id));
  }

  @Get('matriculas/:id/certificado.pdf')
  async certificado(@Param('id', ParseIntPipe) id: number) {
    return pdf(await this.documentos.certificado(id));
  }

  // ?formato=ticket (80 mm) o a4
  @Get('pagos/:id/comprobante.pdf')
  async comprobante(@Param('id', ParseIntPipe) id: number, @Query('formato') f?: string) {
    return pdf(await this.documentos.comprobante(id, formato(f)));
  }
}

// Estudiante: su libreta y sus comprobantes
@Roles('ESTUDIANTE')
@Controller('estudiante')
export class DocumentosEstudianteController {
  constructor(private readonly documentos: DocumentosService) {}

  @Get('grupos/:id/libreta.pdf')
  async libreta(@Param('id', ParseIntPipe) id: number, @UsuarioActual() yo: UsuarioSesion) {
    const idMatricula = await this.documentos.matriculaDelAlumno(yo.id, id);
    return pdf(await this.documentos.libreta(idMatricula));
  }

  @Get('pagos/:id/comprobante.pdf')
  async comprobante(@Param('id', ParseIntPipe) id: number, @Query('formato') f: string | undefined, @UsuarioActual() yo: UsuarioSesion) {
    return pdf(await this.documentos.comprobante(id, formato(f), yo.id));
  }
}

// Público: cualquiera que escanee el QR
@Publico()
@Controller('verificar')
export class VerificarController {
  constructor(private readonly documentos: DocumentosService) {}

  @Get(':codigo')
  verificar(@Param('codigo') codigo: string) {
    return this.documentos.verificar(codigo);
  }
}

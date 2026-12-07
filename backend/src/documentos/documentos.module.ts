import { Module } from '@nestjs/common';
import { DocumentosController, DocumentosEstudianteController, VerificarController } from './documentos.controller.js';
import { DocumentosService } from './documentos.service.js';

@Module({
  controllers: [DocumentosController, DocumentosEstudianteController, VerificarController],
  providers: [DocumentosService],
})
export class DocumentosModule {}

import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CursosModule } from './cursos/cursos.module.js';
import { DocentesModule } from './docentes/docentes.module.js';
import { EstudiantesModule } from './estudiantes/estudiantes.module.js';
import { MatriculasModule } from './matriculas/matriculas.module.js';
import { GruposModule } from './grupos/grupos.module.js';
import { FinanzasModule } from './finanzas/finanzas.module.js';
import { ConfiguracionModule } from './configuracion/configuracion.module.js';
import { DocenteModule } from './docente/docente.module.js';
import { AcademicoModule } from './academico/academico.module.js';
import { EstudianteModule } from './estudiante/estudiante.module.js';
import { CuestionariosModule } from './cuestionarios/cuestionarios.module.js';
import { PanelModule } from './panel/panel.module.js';
import { CobranzaModule } from './cobranza/cobranza.module.js';
import { DocumentosModule } from './documentos/documentos.module.js';
import { SeguridadModule } from './seguridad/seguridad.module.js';
import { MaterialesModule } from './materiales/materiales.module.js';
import { NotificacionesModule } from './notificaciones/notificaciones.module.js';

@Module({
  imports: [
    PrismaModule,
    SeguridadModule,
    AuthModule,
    CursosModule,
    DocentesModule,
    EstudiantesModule,
    MatriculasModule,
    GruposModule,
    FinanzasModule,
    ConfiguracionModule,
    DocenteModule,
    AcademicoModule,
    EstudianteModule,
    CuestionariosModule,
    PanelModule,
    CobranzaModule,
    DocumentosModule,
    MaterialesModule,
    NotificacionesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

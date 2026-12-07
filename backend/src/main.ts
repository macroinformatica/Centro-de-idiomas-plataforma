import 'dotenv/config';
import { join } from 'node:path';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Todas las rutas empiezan con /api  (ej: /api/cursos)
  app.setGlobalPrefix('api');

  // Valida automáticamente los datos que llegan (como los Request de Laravel)
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, stopAtFirstError: true }),
  );

  // Fotos y archivos subidos: backend/uploads  →  /api/archivos/...
  // (como la carpeta public/ de Laravel)
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/api/archivos/' });

  // Permite que el frontend (puerto 5173) llame al backend
  app.enableCors({ origin: 'http://localhost:5173' });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();

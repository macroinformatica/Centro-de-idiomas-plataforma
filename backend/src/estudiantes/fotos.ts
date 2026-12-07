import { BadRequestException } from '@nestjs/common';
import { mkdirSync, unlink } from 'node:fs';
import { extname, join } from 'node:path';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';

// Carpeta donde se guardan las fotos: backend/uploads/estudiantes
export const CARPETA_FOTOS = join(process.cwd(), 'uploads', 'estudiantes');
mkdirSync(CARPETA_FOTOS, { recursive: true });

const FORMATOS = ['.jpg', '.jpeg', '.png', '.webp'];

// Configuración de subida: máximo 2 MB, solo imágenes, nombre único
export const opcionesFoto: Parameters<typeof FileInterceptor>[1] = {
  storage: diskStorage({
    destination: CARPETA_FOTOS,
    filename: (_req, archivo, cb) => {
      const ext = extname(archivo.originalname).toLowerCase();
      cb(null, `est-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, archivo, cb) => {
    if (FORMATOS.includes(extname(archivo.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new BadRequestException('La foto debe ser JPG, PNG o WEBP.'), false);
    }
  },
};

// Borra una foto sin detener el proceso si no existe
export function borrarFoto(nombre: string | null | undefined) {
  if (!nombre) return;
  unlink(join(CARPETA_FOTOS, nombre), () => undefined);
}

import { BadRequestException } from '@nestjs/common';
import { existsSync, mkdirSync, unlink } from 'node:fs';
import { extname, join } from 'node:path';
import { diskStorage } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';

// Archivos de tareas (en Laravel: public/tareas y public/entrega_tareas) y material del curso
export const CARPETA_TAREAS = join(process.cwd(), 'uploads', 'tareas');
export const CARPETA_ENTREGAS = join(process.cwd(), 'uploads', 'entrega_tareas');
export const CARPETA_MATERIALES = join(process.cwd(), 'uploads', 'materiales');
export const CARPETA_VOZ = join(process.cwd(), 'uploads', 'comentarios_voz');
mkdirSync(CARPETA_TAREAS, { recursive: true });
mkdirSync(CARPETA_VOZ, { recursive: true });
mkdirSync(CARPETA_ENTREGAS, { recursive: true });
mkdirSync(CARPETA_MATERIALES, { recursive: true });

export const MB = 1024 * 1024;
export const DOCUMENTOS = ['.pdf', '.doc', '.docx'];
// Audios: lo que graban los celulares (Android → .webm, iPhone → .m4a/.mp4) y los formatos comunes
export const AUDIOS = ['.mp3', '.m4a', '.mp4', '.aac', '.ogg', '.oga', '.opus', '.wav', '.webm'];
export const MATERIAL = [
  ...DOCUMENTOS,
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  ...AUDIOS,
];

export const extension = (nombre: string) => extname(nombre).toLowerCase();
export const esAudio = (nombre: string) => AUDIOS.includes(extension(nombre));

interface Reglas {
  formatos?: string[];
  maximoMb?: number;
  mensaje?: string;
}

// Igual que Laravel: nombre "1697037542_archivo.pdf". Por defecto PDF o Word hasta 2 MB.
export function opcionesArchivo(
  carpeta: string,
  { formatos = DOCUMENTOS, maximoMb = 2, mensaje = 'El archivo debe ser PDF o Word (.doc, .docx), hasta 2 MB.' }: Reglas = {},
): Parameters<typeof FileInterceptor>[1] {
  return {
    storage: diskStorage({
      destination: carpeta,
      filename: (_req, archivo, cb) => {
        // Multer recibe el nombre en latin1; se pasa a UTF-8 para conservar tildes
        const original = Buffer.from(archivo.originalname, 'latin1').toString('utf8');
        const limpio = original.replace(/[^\p{L}\p{N}._ -]+/gu, '_').slice(-120);
        // Si ya hay uno igual en el mismo segundo (p. ej. al reemplazar), se numera para no pisarlo
        const segundos = Math.floor(Date.now() / 1000);
        let nombre = `${segundos}_${limpio}`;
        for (let n = 2; existsSync(join(carpeta, nombre)); n++) nombre = `${segundos}_${n}_${limpio}`;
        cb(null, nombre);
      },
    }),
    limits: { fileSize: maximoMb * MB },
    fileFilter: (_req, archivo, cb) => {
      if (formatos.includes(extension(archivo.originalname))) cb(null, true);
      else cb(new BadRequestException(mensaje), false);
    },
  };
}

// Tareas del docente: PDF, Word o un audio (para ejercicios de escucha), hasta 10 MB
export const opcionesTarea = () =>
  opcionesArchivo(CARPETA_TAREAS, {
    formatos: [...DOCUMENTOS, ...AUDIOS],
    maximoMb: 10,
    mensaje: 'El archivo debe ser PDF, Word o un audio (MP3, M4A, OGG, WAV), hasta 10 MB.',
  });

// Entregas del alumno: PDF/Word (2 MB) o su audio grabado (10 MB). El servicio revisa cuál corresponde.
export const opcionesEntrega = () =>
  opcionesArchivo(CARPETA_ENTREGAS, {
    formatos: [...DOCUMENTOS, ...AUDIOS],
    maximoMb: 10,
    mensaje: 'El archivo debe ser PDF, Word o un audio, hasta 10 MB.',
  });

// Comentario de voz del docente al calificar o devolver una tarea (campo "audio")
export const opcionesVoz = () =>
  opcionesArchivo(CARPETA_VOZ, {
    formatos: AUDIOS,
    maximoMb: 10,
    mensaje: 'El comentario de voz debe ser un audio de hasta 10 MB.',
  });

export const MAXIMO_MATERIAL_MB = 20;
export const opcionesMaterial = () =>
  opcionesArchivo(CARPETA_MATERIALES, {
    formatos: MATERIAL,
    maximoMb: MAXIMO_MATERIAL_MB,
    mensaje: `Formato no permitido. Sube PDF, Word, PowerPoint, Excel, imágenes o audios, hasta ${MAXIMO_MATERIAL_MB} MB. Para videos, comparte el enlace de YouTube o Drive.`,
  });

export function borrarArchivo(carpeta: string, nombre: string | null | undefined) {
  if (nombre) unlink(join(carpeta, nombre), () => undefined);
}

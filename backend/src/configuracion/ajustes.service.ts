import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdirSync, unlink } from 'node:fs';
import { extname, join } from 'node:path';
import { diskStorage } from 'multer';
import { FileInterceptor } from '@nestjs/platform-express';
import { PrismaService } from '../prisma/prisma.service.js';
import { AjustesDto } from './dto/configuracion.dto.js';

// Logo de la empresa: backend/uploads/empresa (en Laravel era public/empresa)
export const CARPETA_EMPRESA = join(process.cwd(), 'uploads', 'empresa');
mkdirSync(CARPETA_EMPRESA, { recursive: true });

const FORMATOS = ['.jpg', '.jpeg', '.png', '.webp'];

export const opcionesLogo: Parameters<typeof FileInterceptor>[1] = {
  storage: diskStorage({
    destination: CARPETA_EMPRESA,
    filename: (_req, archivo, cb) =>
      cb(null, `logo-${Date.now()}${extname(archivo.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, archivo, cb) => {
    if (FORMATOS.includes(extname(archivo.originalname).toLowerCase())) cb(null, true);
    else cb(new BadRequestException('El logo debe ser JPG, PNG o WEBP.'), false);
  },
};

@Injectable()
export class AjustesService {
  constructor(private readonly prisma: PrismaService) {}

  // Datos de la empresa (solo hay una fila, como Ajuste::first() de Laravel)
  async obtener() {
    return this.prisma.ajustes.findFirst({ orderBy: { idAjuste: 'asc' } });
  }

  // Lo que se muestra sin iniciar sesión (login y menú): nombre y logo
  async publico() {
    const a = await this.obtener();
    return { nombre: a?.nombre ?? 'Centro de Idiomas', logo: a?.logo ?? null };
  }

  async guardar(dto: AjustesDto, logo?: string) {
    const actual = await this.obtener();
    const datos = {
      nombre: dto.nombre,
      direccion: dto.direccion,
      telefono: dto.telefono,
      ruc: dto.ruc,
      correo: dto.correo ?? null,
      ...(logo ? { logo } : {}),
    };
    try {
      const guardado = actual
        ? await this.prisma.ajustes.update({ where: { idAjuste: actual.idAjuste }, data: datos })
        : await this.prisma.ajustes.create({ data: datos });
      // Borra el logo anterior si se subió uno nuevo
      if (logo && actual?.logo && actual.logo !== logo) unlink(join(CARPETA_EMPRESA, actual.logo), () => undefined);
      return guardado;
    } catch (error) {
      if (logo) unlink(join(CARPETA_EMPRESA, logo), () => undefined);
      throw error;
    }
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ahoraEnLima } from '../comun/fechas.js';
import { DocenteService } from '../docente/docente.service.js';
import { EstudianteService } from '../estudiante/estudiante.service.js';
import { borrarArchivo, CARPETA_MATERIALES } from '../docente/archivos.js';
import { MaterialDto } from './materiales.dto.js';

type Subido = { filename: string; size: number } | undefined;

type Material = {
  idMaterial: number;
  titulo: string;
  descripcion: string | null;
  tipo: string;
  archivo: string | null;
  peso: number | null;
  enlace: string | null;
  visible: boolean;
  fechaCreacion: Date;
};

const publico = (m: Material) => ({
  idMaterial: m.idMaterial,
  titulo: m.titulo,
  descripcion: m.descripcion,
  tipo: m.tipo,
  archivo: m.archivo,
  peso: m.peso,
  enlace: m.enlace,
  visible: m.visible,
  creado: m.fechaCreacion.toISOString().slice(0, 19),
});

// Material del curso: guías, audios, presentaciones o enlaces que el docente comparte
// en cada módulo de su grupo. El alumno solo ve los que están visibles.
@Injectable()
export class MaterialesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly docente: DocenteService,
    private readonly estudiante: EstudianteService,
  ) {}

  // ───── Docente ─────

  async listarDocente(idGrupo: number, nroModulo: number, idDocente: number) {
    await this.docente.grupoPropio(idGrupo, idDocente);
    const lista = await this.prisma.materiales.findMany({
      where: { idGrupo, nroModulo },
      orderBy: { idMaterial: 'asc' },
    });
    return lista.map(publico);
  }

  async crear(idGrupo: number, nroModulo: number, dto: MaterialDto, subido: Subido, idDocente: number) {
    try {
      await this.docente.grupoPropio(idGrupo, idDocente);
      const alumnos = await this.prisma.modulos.count({ where: { idGrupo, nroModulo } });
      if (!alumnos) throw new BadRequestException('Ese módulo no tiene alumnos en este grupo.');
      const datos = this.datos(dto, subido, null);
      const m = await this.prisma.materiales.create({
        data: { ...datos, idGrupo, nroModulo, visible: dto.visible ?? true, fechaCreacion: ahoraEnLima() },
      });
      return publico(m);
    } catch (error) {
      borrarArchivo(CARPETA_MATERIALES, subido?.filename);
      throw error;
    }
  }

  async editar(idMaterial: number, dto: MaterialDto, subido: Subido, idDocente: number) {
    try {
      const actual = await this.propio(idMaterial, idDocente);
      const datos = this.datos(dto, subido, actual);
      const m = await this.prisma.materiales.update({
        where: { idMaterial },
        data: { ...datos, ...(dto.visible === undefined ? {} : { visible: dto.visible }) },
      });
      // Si cambió el archivo, o pasó a ser un enlace, el archivo anterior ya no se usa
      if (actual.archivo && actual.archivo !== m.archivo) borrarArchivo(CARPETA_MATERIALES, actual.archivo);
      return publico(m);
    } catch (error) {
      borrarArchivo(CARPETA_MATERIALES, subido?.filename);
      throw error;
    }
  }

  async cambiarVisible(idMaterial: number, visible: boolean, idDocente: number) {
    await this.propio(idMaterial, idDocente);
    const m = await this.prisma.materiales.update({ where: { idMaterial }, data: { visible } });
    return publico(m);
  }

  async eliminar(idMaterial: number, idDocente: number) {
    const m = await this.propio(idMaterial, idDocente);
    await this.prisma.materiales.delete({ where: { idMaterial } });
    borrarArchivo(CARPETA_MATERIALES, m.archivo);
    return { mensaje: 'Material eliminado.', titulo: m.titulo };
  }

  // ───── Estudiante ─────

  async listarEstudiante(idGrupo: number, nroModulo: number, idEstudiante: number) {
    await this.estudiante.miModulo(idEstudiante, idGrupo, nroModulo);
    const lista = await this.prisma.materiales.findMany({
      where: { idGrupo, nroModulo, visible: true },
      orderBy: { idMaterial: 'asc' },
    });
    return lista.map(publico);
  }

  // ───── Ayudantes ─────

  private async propio(idMaterial: number, idDocente: number) {
    const m = await this.prisma.materiales.findUnique({ where: { idMaterial } });
    if (!m) throw new NotFoundException('El material no existe.');
    await this.docente.grupoPropio(m.idGrupo, idDocente);
    return m;
  }

  // Un material es archivo o enlace, nunca ambos
  private datos(dto: MaterialDto, subido: Subido, actual: Material | null) {
    const base = { titulo: dto.titulo, descripcion: dto.descripcion ?? null, tipo: dto.tipo };
    if (dto.tipo === 'ENLACE') {
      if (subido) throw new BadRequestException('Elegiste compartir un enlace; quita el archivo.');
      if (!dto.enlace) throw new BadRequestException('Pega el enlace que quieres compartir.');
      return { ...base, enlace: dto.enlace, archivo: null, peso: null };
    }
    if (subido) return { ...base, archivo: subido.filename, peso: subido.size, enlace: null };
    if (actual?.tipo === 'ARCHIVO' && actual.archivo) return { ...base, archivo: actual.archivo, peso: actual.peso, enlace: null };
    throw new BadRequestException('Elige el archivo que quieres compartir.');
  }
}

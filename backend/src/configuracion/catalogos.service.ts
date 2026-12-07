import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { eliminarConAviso, ListarDto, POR_PAGINA } from '../comun/paginar.js';
import { FormaPagoDto, ProductoDto, TipoDescuentoDto } from './dto/configuracion.dto.js';

// Productos, formas de pago y tipos de descuento:
// tablas simples con listado, creación, edición y eliminación.
@Injectable()
export class CatalogosService {
  constructor(private readonly prisma: PrismaService) {}

  // ───── Productos ─────
  async listarProductos({ buscar = '', pagina = 1 }: ListarDto) {
    const where = { nombreProducto: { contains: buscar.trim() } };
    const [datos, total] = await Promise.all([
      this.prisma.productos.findMany({
        where,
        orderBy: { nombreProducto: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.productos.count({ where }),
    ]);
    return { datos: datos.map((p) => ({ ...p, precio: Number(p.precio) })), total, pagina, porPagina: POR_PAGINA };
  }

  async guardarProducto(dto: ProductoDto, idProducto?: number) {
    if (idProducto) await this.existe(this.prisma.productos.findUnique({ where: { idProducto } }), 'El producto');
    const repetido = await this.prisma.productos.findFirst({
      where: { nombreProducto: dto.nombreProducto, ...(idProducto ? { NOT: { idProducto } } : {}) },
    });
    if (repetido) throw new ConflictException('Ya existe un producto con ese nombre.');

    const datos = { nombreProducto: dto.nombreProducto, precio: dto.precio };
    const producto = idProducto
      ? await this.prisma.productos.update({ where: { idProducto }, data: datos })
      : await this.prisma.productos.create({ data: datos });
    return { ...producto, precio: Number(producto.precio) };
  }

  async eliminarProducto(idProducto: number) {
    await this.existe(this.prisma.productos.findUnique({ where: { idProducto } }), 'El producto');
    await eliminarConAviso(
      () => this.prisma.productos.delete({ where: { idProducto } }),
      'No se puede eliminar: el producto ya se usó en pagos o créditos.',
    );
    return { mensaje: 'Producto eliminado.' };
  }

  // ───── Formas de pago ─────
  async listarFormasPago({ buscar = '', pagina = 1 }: ListarDto) {
    const where = { nombreFP: { contains: buscar.trim() } };
    const [datos, total] = await Promise.all([
      this.prisma.formas_pago.findMany({
        where,
        orderBy: { nombreFP: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.formas_pago.count({ where }),
    ]);
    return { datos, total, pagina, porPagina: POR_PAGINA };
  }

  async guardarFormaPago(dto: FormaPagoDto, idFormaPago?: number) {
    if (idFormaPago) await this.existe(this.prisma.formas_pago.findUnique({ where: { idFormaPago } }), 'La forma de pago');
    const repetido = await this.prisma.formas_pago.findFirst({
      where: { nombreFP: dto.nombreFP, ...(idFormaPago ? { NOT: { idFormaPago } } : {}) },
    });
    if (repetido) throw new ConflictException('Ya existe una forma de pago con ese nombre.');

    return idFormaPago
      ? this.prisma.formas_pago.update({ where: { idFormaPago }, data: { nombreFP: dto.nombreFP } })
      : this.prisma.formas_pago.create({ data: { nombreFP: dto.nombreFP } });
  }

  async eliminarFormaPago(idFormaPago: number) {
    await this.existe(this.prisma.formas_pago.findUnique({ where: { idFormaPago } }), 'La forma de pago');
    await eliminarConAviso(
      () => this.prisma.formas_pago.delete({ where: { idFormaPago } }),
      'No se puede eliminar: ya hay pagos registrados con esta forma de pago.',
    );
    return { mensaje: 'Forma de pago eliminada.' };
  }

  // ───── Tipos de descuento ─────
  async listarDescuentos({ buscar = '', pagina = 1 }: ListarDto) {
    const where = { nombreTP: { contains: buscar.trim() } };
    const [datos, total] = await Promise.all([
      this.prisma.tipos_descuento.findMany({
        where,
        orderBy: { valorPorcentaje: 'asc' },
        skip: (pagina - 1) * POR_PAGINA,
        take: POR_PAGINA,
      }),
      this.prisma.tipos_descuento.count({ where }),
    ]);
    return { datos, total, pagina, porPagina: POR_PAGINA };
  }

  async guardarDescuento(dto: TipoDescuentoDto, idTipoDescuento?: number) {
    if (idTipoDescuento) {
      await this.existe(this.prisma.tipos_descuento.findUnique({ where: { idTipoDescuento } }), 'El descuento');
    }
    const repetido = await this.prisma.tipos_descuento.findFirst({
      where: { nombreTP: dto.nombreTP, ...(idTipoDescuento ? { NOT: { idTipoDescuento } } : {}) },
    });
    if (repetido) throw new ConflictException('Ya existe un descuento con ese nombre.');

    const datos = { nombreTP: dto.nombreTP, valorPorcentaje: dto.valorPorcentaje };
    return idTipoDescuento
      ? this.prisma.tipos_descuento.update({ where: { idTipoDescuento }, data: datos })
      : this.prisma.tipos_descuento.create({ data: datos });
  }

  async eliminarDescuento(idTipoDescuento: number) {
    await this.existe(this.prisma.tipos_descuento.findUnique({ where: { idTipoDescuento } }), 'El descuento');
    // Los créditos guardan el porcentaje, no el tipo, así que siempre se puede eliminar
    await this.prisma.tipos_descuento.delete({ where: { idTipoDescuento } });
    return { mensaje: 'Descuento eliminado.' };
  }

  private async existe(consulta: Promise<unknown>, nombre: string) {
    if (!(await consulta)) throw new NotFoundException(`${nombre} no existe.`);
  }
}

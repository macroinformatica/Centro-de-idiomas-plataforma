import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.js';
import { ListarDto } from '../comun/paginar.js';
import { CatalogosService } from './catalogos.service.js';
import { FormaPagoDto, ProductoDto, TipoDescuentoDto } from './dto/configuracion.dto.js';

// /api/productos, /api/formas-pago y /api/tipos-descuento. Solo el administrador.
@Roles('ADMINISTRADOR')
@Controller()
export class CatalogosController {
  constructor(private readonly catalogos: CatalogosService) {}

  // ───── Productos ─────
  @Get('productos')
  listarProductos(@Query() filtros: ListarDto) {
    return this.catalogos.listarProductos(filtros);
  }
  @Post('productos')
  crearProducto(@Body() dto: ProductoDto) {
    return this.catalogos.guardarProducto(dto);
  }
  @Patch('productos/:id')
  editarProducto(@Param('id', ParseIntPipe) id: number, @Body() dto: ProductoDto) {
    return this.catalogos.guardarProducto(dto, id);
  }
  @Delete('productos/:id')
  eliminarProducto(@Param('id', ParseIntPipe) id: number) {
    return this.catalogos.eliminarProducto(id);
  }

  // ───── Formas de pago ─────
  @Get('formas-pago')
  listarFormasPago(@Query() filtros: ListarDto) {
    return this.catalogos.listarFormasPago(filtros);
  }
  @Post('formas-pago')
  crearFormaPago(@Body() dto: FormaPagoDto) {
    return this.catalogos.guardarFormaPago(dto);
  }
  @Patch('formas-pago/:id')
  editarFormaPago(@Param('id', ParseIntPipe) id: number, @Body() dto: FormaPagoDto) {
    return this.catalogos.guardarFormaPago(dto, id);
  }
  @Delete('formas-pago/:id')
  eliminarFormaPago(@Param('id', ParseIntPipe) id: number) {
    return this.catalogos.eliminarFormaPago(id);
  }

  // ───── Tipos de descuento ─────
  @Get('tipos-descuento')
  listarDescuentos(@Query() filtros: ListarDto) {
    return this.catalogos.listarDescuentos(filtros);
  }
  @Post('tipos-descuento')
  crearDescuento(@Body() dto: TipoDescuentoDto) {
    return this.catalogos.guardarDescuento(dto);
  }
  @Patch('tipos-descuento/:id')
  editarDescuento(@Param('id', ParseIntPipe) id: number, @Body() dto: TipoDescuentoDto) {
    return this.catalogos.guardarDescuento(dto, id);
  }
  @Delete('tipos-descuento/:id')
  eliminarDescuento(@Param('id', ParseIntPipe) id: number) {
    return this.catalogos.eliminarDescuento(id);
  }
}

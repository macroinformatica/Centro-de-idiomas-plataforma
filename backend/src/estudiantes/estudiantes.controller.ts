import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../auth/roles.js';
import { EstudiantesService } from './estudiantes.service.js';
import { EstudianteDto, ListarEstudiantesDto } from './dto/estudiante.dto.js';
import { opcionesFoto } from './fotos.js';

// Solo el administrador gestiona estudiantes
@Roles('ADMINISTRADOR')
@Controller('estudiantes')
export class EstudiantesController {
  constructor(private readonly estudiantesService: EstudiantesService) {}

  @Get() // GET /api/estudiantes?buscar=&pagina=
  listar(@Query() filtros: ListarEstudiantesDto) {
    return this.estudiantesService.listar(filtros);
  }

  @Get(':id') // GET /api/estudiantes/6
  ver(@Param('id', ParseIntPipe) id: number) {
    return this.estudiantesService.buscarPorId(id);
  }

  @Post() // POST /api/estudiantes  (formulario con campo "foto" opcional)
  @UseInterceptors(FileInterceptor('foto', opcionesFoto))
  crear(@Body() dto: EstudianteDto, @UploadedFile() foto?: Express.Multer.File) {
    return this.estudiantesService.crear(dto, foto?.filename);
  }

  @Patch(':id') // PATCH /api/estudiantes/6
  @UseInterceptors(FileInterceptor('foto', opcionesFoto))
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstudianteDto,
    @UploadedFile() foto?: Express.Multer.File,
  ) {
    return this.estudiantesService.actualizar(id, dto, foto?.filename);
  }

  @Delete(':id') // DELETE /api/estudiantes/6
  eliminar(@Param('id', ParseIntPipe) id: number) {
    return this.estudiantesService.eliminar(id);
  }
}

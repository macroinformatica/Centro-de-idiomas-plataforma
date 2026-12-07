import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { CuentasService, MAX_INTENTOS, MINUTOS_BLOQUEO } from '../seguridad/cuentas.service.js';
import { UsuarioSesion } from './roles.js';
import { cargoDe } from '../seguridad/permisos.js';

interface Candidata {
  sesion: UsuarioSesion;
  hash: string;
  inactiva?: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly cuentas: CuentasService,
  ) {}

  // Misma lógica que tu LoginController de Laravel: busca en users (administradores),
  // luego estudiantes y luego docentes. Las contraseñas de Laravel ($2y$...) funcionan tal cual.
  // Además: tras 5 intentos fallidos la cuenta se bloquea 15 minutos, y si la contraseña
  // es el mismo número de documento (o la puso secretaría) pide cambiarla al entrar.
  async login(nroDoc: string, password: string) {
    const candidatas = await this.candidatas(nroDoc);
    let bloqueada = 0;

    for (const c of candidatas) {
      const minutos = await this.cuentas.minutosBloqueo(c.sesion.rol, c.sesion.id);
      if (minutos > 0) {
        bloqueada = Math.max(bloqueada, minutos);
        continue;
      }
      if (await bcrypt.compare(password, c.hash)) {
        if (c.inactiva) throw new UnauthorizedException('Tu cuenta está inactiva. Comunícate con el administrador.');
        const marcada = await this.cuentas.registrarIngreso(c.sesion.rol, c.sesion.id);
        return this.crearSesion({ ...c.sesion, ...(marcada || password === nroDoc ? { cambiarClave: true } : {}) });
      }
    }

    // Nadie coincidió: se cuenta el intento en las cuentas con ese documento
    for (const c of candidatas) {
      if ((await this.cuentas.minutosBloqueo(c.sesion.rol, c.sesion.id)) > 0) continue;
      if (await this.cuentas.registrarFallo(c.sesion.rol, c.sesion.id)) bloqueada = MINUTOS_BLOQUEO;
    }
    if (bloqueada) {
      throw new HttpException(
        `Por seguridad, la cuenta se bloqueó tras ${MAX_INTENTOS} intentos fallidos. Inténtalo en ${bloqueada} ${
          bloqueada === 1 ? 'minuto' : 'minutos'
        } o pide a secretaría un enlace para crear una nueva contraseña.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    throw new UnauthorizedException('El documento o la contraseña no son correctos.');
  }

  private async candidatas(nroDoc: string): Promise<Candidata[]> {
    const [admin, estudiante, docente] = await Promise.all([
      this.prisma.users.findFirst({ where: { nroDoc } }),
      this.prisma.estudiantes.findFirst({ where: { nroDoc } }),
      this.prisma.docentes.findFirst({ where: { nroDoc } }),
    ]);
    const lista: Candidata[] = [];
    if (admin) {
      lista.push({
        sesion: { id: admin.id, nombre: admin.name, nroDoc: admin.nroDoc, rol: 'ADMINISTRADOR', cargo: cargoDe(admin.tipUse) },
        hash: admin.password,
        inactiva: admin.estUse !== 'ACTIVO',
      });
    }
    if (estudiante) {
      lista.push({
        sesion: { id: estudiante.idEstudiante, nombre: estudiante.nomEst, nroDoc: estudiante.nroDoc, rol: 'ESTUDIANTE' },
        hash: estudiante.password,
      });
    }
    if (docente) {
      lista.push({
        sesion: { id: docente.idDocente, nombre: docente.nomDoc, nroDoc: docente.nroDoc, rol: 'DOCENTE' },
        hash: docente.password,
      });
    }
    return lista;
  }

  async crearSesion(usuario: UsuarioSesion) {
    const { id, nombre, nroDoc, rol, cambiarClave, cargo } = usuario;
    const sesion: UsuarioSesion = { id, nombre, nroDoc, rol, ...(cargo ? { cargo } : {}), ...(cambiarClave ? { cambiarClave: true } : {}) };
    const token = await this.jwt.signAsync({ ...sesion });
    return { token, usuario: sesion };
  }
}

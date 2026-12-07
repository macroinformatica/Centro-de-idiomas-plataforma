import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from '@nestjs/common';
import { catchError, tap, throwError } from 'rxjs';
import type { UsuarioSesion } from '../auth/roles.js';
import { ActividadService } from './actividad.service.js';
import { SIN_REGISTRO } from './acciones.js';
import { NOMBRE_CARGO } from './permisos.js';

// Anota en el historial cada acción que cambia algo (crear, editar, eliminar, cobrar…)
// y también los ingresos al sistema. Las consultas (GET) no se anotan.
@Injectable()
export class ActividadInterceptor implements NestInterceptor {
  constructor(private readonly actividad: ActividadService) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest();
    const metodo: string = req.method;
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(metodo)) return next.handle();

    const ruta = String(req.route?.path ?? req.path).replace(/^\/api/, '');
    const clave = `${metodo} ${ruta}`;
    if (SIN_REGISTRO.has(clave)) return next.handle();
    const esLogin = clave === 'POST /auth/login';

    return next.handle().pipe(
      tap((respuesta: { usuario?: UsuarioSesion } | undefined) => {
        const quien = esLogin ? (respuesta?.usuario ?? null) : ((req.usuario as UsuarioSesion | undefined) ?? null);
        const como = quien?.cargo ? NOMBRE_CARGO[quien.cargo] : quien?.rol.toLowerCase();
        this.actividad.registrar(req, clave, quien, esLogin && quien ? `como ${como}` : undefined, esLogin ? undefined : respuesta);
      }),
      catchError((error: unknown) => {
        if (esLogin && error instanceof HttpException) {
          const estado = error.getStatus();
          if (estado === 401) this.actividad.registrarIngresoFallido(req, 'Intento de ingreso fallido');
          if (estado === 429) this.actividad.registrarIngresoFallido(req, 'Ingreso bloqueado por intentos');
        }
        return throwError(() => error);
      }),
    );
  }
}

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { hashSessionToken } from '../security/session-token';
import { ALLOW_PENDING_PASSWORD_KEY, AuthUser, IS_PUBLIC_KEY, ROLES_KEY } from './auth.decorators';
import type { CodigoRolSistema } from './roles.constants';

/** Intervalo mínimo entre actualizaciones de "ultimo_uso" para no escribir en cada petición. */
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Guard global: exige un token de sesión válido (Bearer) en todas las rutas
 * salvo las marcadas con @Public(). Luego aplica @Roles() si existe.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = extractBearer(req);
    if (!token) throw new UnauthorizedException('Sesión requerida.');

    const now = new Date();
    const session = await this.prisma.sesion.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      include: { usuario: { include: { rolSistema: true } } },
    });
    if (!session || session.revocadaEn || session.expiraEn <= now) {
      throw new UnauthorizedException('Sesión inválida o expirada.');
    }
    const u = session.usuario;
    if (u.estado !== 'ACTIVO') throw new UnauthorizedException('La cuenta está inactiva.');

    if (!session.ultimoUso || now.getTime() - session.ultimoUso.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.sesion.update({ where: { id: session.id }, data: { ultimoUso: now } });
    }

    const codigoRol = u.rolSistema.codigo as CodigoRolSistema;
    req.user = {
      id: u.id,
      email: u.email,
      nombreCompleto: u.nombreCompleto,
      rolSistema: codigoRol,
      rolSistemaNombre: u.rolSistema.nombre,
      debeCambiarPassword: u.debeCambiarPassword,
      sessionId: session.id,
    };

    const allowPending = this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_PASSWORD_KEY, targets);
    if (u.debeCambiarPassword && !allowPending) {
      throw new ForbiddenException({
        message: 'Debe cambiar su contraseña temporal antes de continuar.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    const roles = this.reflector.getAllAndOverride<CodigoRolSistema[] | undefined>(ROLES_KEY, targets);
    if (roles && roles.length > 0 && !roles.includes(codigoRol)) {
      throw new ForbiddenException('No tiene permisos para esta operación.');
    }
    return true;
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
  return value.trim();
}

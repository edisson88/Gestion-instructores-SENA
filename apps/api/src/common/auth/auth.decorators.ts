import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { RolSistema } from '../../generated/prisma/enums';

export interface AuthUser {
  id: string;
  email: string;
  nombreCompleto: string;
  rolSistema: RolSistema;
  debeCambiarPassword: boolean;
  sessionId: string;
}

export const IS_PUBLIC_KEY = 'isPublic';
/** Ruta accesible sin sesión (login, solicitud de registro, health). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ALLOW_PENDING_PASSWORD_KEY = 'allowPendingPassword';
/** Ruta permitida aunque el usuario deba cambiar su contraseña temporal. */
export const AllowPendingPasswordChange = () => SetMetadata(ALLOW_PENDING_PASSWORD_KEY, true);

export const ROLES_KEY = 'roles';
/** Restringe la ruta a uno o más roles de sistema. */
export const Roles = (...roles: RolSistema[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest();
  return req.user as AuthUser;
});

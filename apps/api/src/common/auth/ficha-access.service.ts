import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { RolAsignacion } from '../../generated/prisma/enums';
import type { AuthUser } from './auth.decorators';

/**
 * Autorización por ficha asignada. Toda ruta que exponga datos de una ficha
 * debe pasar por aquí: ocultar botones en la web NO es autorización.
 */
@Injectable()
export class FichaAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureFichaYPeriodo(fichaId: string, periodoId: string) {
    const [ficha, periodo] = await Promise.all([
      this.prisma.ficha.findUnique({ where: { id: fichaId } }),
      this.prisma.periodoReporte.findUnique({ where: { id: periodoId } }),
    ]);
    if (!ficha) throw new NotFoundException('Ficha no encontrada.');
    if (!periodo) throw new NotFoundException('Periodo no encontrado.');
    return { ficha, periodo };
  }

  /** Roles activos del usuario en la ficha/periodo. */
  async rolesEnFicha(userId: string, fichaId: string, periodoId: string): Promise<RolAsignacion[]> {
    const asignaciones = await this.prisma.asignacionFicha.findMany({
      where: { usuarioId: userId, fichaId, periodoId, activa: true },
      select: { rol: true },
    });
    return asignaciones.map((a) => a.rol);
  }

  /** Lectura: coordinación o cualquier instructor asignado a la ficha en el periodo. */
  async assertPuedeLeer(user: AuthUser, fichaId: string, periodoId: string): Promise<RolAsignacion[]> {
    if (user.rolSistema === 'COORDINACION') return [];
    const roles = await this.rolesEnFicha(user.id, fichaId, periodoId);
    if (roles.length === 0) throw new ForbiddenException('No está asignado a esta ficha en el periodo.');
    return roles;
  }

  /** Escritura: solo instructores con alguno de los roles requeridos en la ficha/periodo. */
  async assertPuedeEditar(user: AuthUser, fichaId: string, periodoId: string, rolesPermitidos: RolAsignacion[]) {
    const roles = await this.rolesEnFicha(user.id, fichaId, periodoId);
    if (!roles.some((r) => rolesPermitidos.includes(r))) {
      throw new ForbiddenException(
        `Solo un instructor asignado como ${rolesPermitidos.join(' o ')} de esta ficha puede diligenciar este informe.`,
      );
    }
    return roles;
  }
}

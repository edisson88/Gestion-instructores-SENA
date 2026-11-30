import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from './auth.decorators';
import { isGestionRole, type CodigoRolFicha } from './roles.constants';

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

  /** Códigos de roles activos del usuario en la ficha/periodo. */
  async rolesEnFicha(userId: string, fichaId: string, periodoId: string): Promise<CodigoRolFicha[]> {
    const asignaciones = await this.prisma.asignacionFicha.findMany({
      where: { usuarioId: userId, fichaId, periodoId, activa: true },
      include: { rol: { select: { codigo: true } } },
    });
    return asignaciones.map((a) => a.rol.codigo as CodigoRolFicha);
  }

  /** Lectura: admin/coordinador o cualquier instructor asignado a la ficha en el periodo. */
  async assertPuedeLeer(user: AuthUser, fichaId: string, periodoId: string): Promise<CodigoRolFicha[]> {
    if (isGestionRole(user.rolSistema)) return [];
    const roles = await this.rolesEnFicha(user.id, fichaId, periodoId);
    if (roles.length === 0) throw new ForbiddenException('No está asignado a esta ficha en el periodo.');
    return roles;
  }

  /** Escritura: solo instructores con alguno de los roles requeridos en la ficha/periodo. */
  async assertPuedeEditar(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    rolesPermitidos: readonly CodigoRolFicha[],
  ) {
    const roles = await this.rolesEnFicha(user.id, fichaId, periodoId);
    if (!roles.some((r) => rolesPermitidos.includes(r))) {
      throw new ForbiddenException(
        `Solo un instructor asignado (${rolesPermitidos.join(', ')}) a esta ficha puede diligenciar este informe.`,
      );
    }
    return roles;
  }
}

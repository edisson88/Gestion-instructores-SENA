import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.decorators';
import type { CodigoRolFicha } from '../../common/auth/roles.constants';

@Injectable()
export class InstructorService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Devuelve únicamente las fichas asignadas al instructor autenticado para un periodo.
   * Si no se indica periodoId, toma el periodo ABIERTO más reciente (o el último existente).
   */
  async misFichas(user: AuthUser, periodoId?: string) {
    const periodo = periodoId
      ? await this.prisma.periodoReporte.findUnique({ where: { id: periodoId } })
      : (await this.prisma.periodoReporte.findFirst({
          where: { estado: 'ABIERTO' },
          orderBy: { fechaInicio: 'desc' },
        })) ??
        (await this.prisma.periodoReporte.findFirst({ orderBy: { fechaInicio: 'desc' } }));

    if (!periodo) {
      return { periodo: null, fichas: [] };
    }

    const asignaciones = await this.prisma.asignacionFicha.findMany({
      where: {
        usuarioId: user.id,
        periodoId: periodo.id,
        activa: true,
        ficha: { estado: 'ACTIVA' },
      },
      include: {
        ficha: true,
        rol: { select: { codigo: true } },
      },
      orderBy: [{ ficha: { numero: 'asc' } }, { rol: { codigo: 'asc' } }],
    });

    const porFicha = new Map<
      string,
      {
        ficha: (typeof asignaciones)[number]['ficha'];
        roles: CodigoRolFicha[];
      }
    >();

    for (const a of asignaciones) {
      const codigoRol = a.rol.codigo as CodigoRolFicha;
      const actual = porFicha.get(a.fichaId);
      if (actual) {
        if (!actual.roles.includes(codigoRol)) actual.roles.push(codigoRol);
      } else {
        porFicha.set(a.fichaId, { ficha: a.ficha, roles: [codigoRol] });
      }
    }

    const fichaIds = Array.from(porFicha.keys());
    const juicios = fichaIds.length
      ? await this.prisma.juicioEvaluativo.findMany({
          where: { periodoId: periodo.id, fichaId: { in: fichaIds } },
          include: {
            soportes: {
              where: { tipoSoporte: 'REPORTE_JUICIOS_SOFIA', vigente: true },
              take: 1,
            },
          },
        })
      : [];

    const juicioPorFicha = new Map(juicios.map((j) => [j.fichaId, j]));

    const fichas = Array.from(porFicha.values()).map(({ ficha, roles }) => {
      const juicio = juicioPorFicha.get(ficha.id) ?? null;
      const soporte = juicio?.soportes[0] ?? null;
      return {
        ficha: {
          id: ficha.id,
          numero: ficha.numero,
          programaFormacion: ficha.programaFormacion,
          nivelFormacion: ficha.nivelFormacion,
          jornada: ficha.jornada,
          sede: ficha.sede,
        },
        roles,
        estadoJuicios: juicio ? juicio.estado : ('SIN_DILIGENCIAR' as const),
        ultimaActualizacion: juicio?.updatedAt ?? null,
        juicioResumen: juicio
          ? {
              fechaCorte: juicio.fechaCorte ? juicio.fechaCorte.toISOString().slice(0, 10) : null,
              cantidadEvaluados: juicio.cantidadEvaluados,
              cantidadJuiciosCompletos: juicio.cantidadJuiciosCompletos,
              cantidadJuiciosPendientes: juicio.cantidadJuiciosPendientes,
              enviadoEn: juicio.enviadoEn,
            }
          : null,
        soporteVigente: soporte
          ? {
              id: soporte.id,
              url: soporte.url,
              estado: soporte.estado,
              observacionRevision: soporte.observacionRevision,
              revisadoEn: soporte.revisadoEn,
            }
          : null,
      };
    });

    return {
      periodo: {
        id: periodo.id,
        codigo: periodo.codigo,
        nombre: periodo.nombre,
        estado: periodo.estado,
      },
      fichas,
    };
  }
}

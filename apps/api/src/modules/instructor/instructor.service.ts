import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { ROLES_FICHA, type CodigoRolFicha } from '../../common/auth/roles.constants';
import { normalizeText } from '../../common/utils/normalize';
import type { ActualizarLineaBaseInstructorDto } from './instructor.dto';

@Injectable()
export class InstructorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: FichaAccessService,
  ) {}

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
    const [juicios, lineasBase] = fichaIds.length
      ? await Promise.all([
          this.prisma.juicioEvaluativo.findMany({
            where: { periodoId: periodo.id, fichaId: { in: fichaIds } },
            include: {
              soportes: {
                where: { tipoSoporte: 'REPORTE_JUICIOS_SOFIA', vigente: true },
                take: 1,
              },
            },
          }),
          this.prisma.lineaBaseFicha.findMany({
            where: { fichaId: { in: fichaIds } },
            orderBy: { createdAt: 'desc' },
          }),
        ])
      : [[], []];

    const juicioPorFicha = new Map(juicios.map((j) => [j.fichaId, j]));
    const lineaBasePorFicha = new Map<string, (typeof lineasBase)[number]>();
    for (const lb of lineasBase) {
      if (!lineaBasePorFicha.has(lb.fichaId)) lineaBasePorFicha.set(lb.fichaId, lb);
    }

    const fichas = Array.from(porFicha.values()).map(({ ficha, roles }) => {
      const juicio = juicioPorFicha.get(ficha.id) ?? null;
      const soporte = juicio?.soportes[0] ?? null;
      const lb = lineaBasePorFicha.get(ficha.id) ?? null;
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
        lineaBase: lb
          ? {
              id: lb.id,
              fuente: lb.fuente,
              filaExcel: lb.filaExcel,
              fechaCorte: lb.fechaCorte ? lb.fechaCorte.toISOString().slice(0, 10) : null,
              programaEnFuente: lb.programaEnFuente,
              nivelEnFuente: lb.nivelEnFuente,
              matriculados: lb.matriculados,
              retirados: lb.retirados,
              cancelados: lb.cancelados,
              enFormacion: lb.enFormacion,
              enProcesoCancelacion: lb.enProcesoCancelacion,
              participando: lb.participando,
              inicioLectiva: lb.inicioLectiva ? lb.inicioLectiva.toISOString().slice(0, 10) : null,
              finLectiva: lb.finLectiva ? lb.finLectiva.toISOString().slice(0, 10) : null,
              finProductiva: lb.finProductiva ? lb.finProductiva.toISOString().slice(0, 10) : null,
              finFicha: lb.finFicha ? lb.finFicha.toISOString().slice(0, 10) : null,
              alertas: lb.alertas,
              requiereRevision: lb.requiereRevision,
              estadoRevision: lb.estadoRevision,
              observacionRevision: lb.observacionRevision,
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

  /**
   * Permite al instructor asignado a la ficha editar directamente las estadísticas
   * de la línea base en un periodo abierto.
   */
  async actualizarLineaBase(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: ActualizarLineaBaseInstructorDto,
  ) {
    const { ficha, periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    await this.access.assertPuedeEditar(user, fichaId, periodoId, ROLES_FICHA);
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }

    const fechaCorte =
      dto.fechaCorte === undefined
        ? undefined
        : dto.fechaCorte
          ? new Date(`${dto.fechaCorte}T00:00:00Z`)
          : null;

    const existente = await this.prisma.lineaBaseFicha.findFirst({
      where: { fichaId },
      orderBy: { createdAt: 'desc' },
    });

    const dataUpdate = {
      matriculados: dto.matriculados,
      retirados: dto.retirados,
      cancelados: dto.cancelados,
      enFormacion: dto.enFormacion,
      enProcesoCancelacion: dto.enProcesoCancelacion,
      participando: dto.participando,
      fechaCorte,
      observacionRevision:
        dto.observacionRevision === undefined ? undefined : normalizeText(dto.observacionRevision),
      estadoRevision: 'REVISADO' as const,
      requiereRevision: false,
      revisadoPorId: user.id,
      revisadoEn: new Date(),
    };

    const lb = existente
      ? await this.prisma.lineaBaseFicha.update({
          where: { id: existente.id },
          data: dataUpdate,
        })
      : await this.prisma.lineaBaseFicha.create({
          data: {
            fichaId,
            fuente: 'REGISTRO_INSTRUCTOR',
            filaExcel: 0,
            programaEnFuente: ficha.programaFormacion,
            nivelEnFuente: ficha.nivelFormacion,
            voceroCoincidencia: 'MANUAL',
            etapaPracticaCoincidencia: 'MANUAL',
            matriculados: dto.matriculados ?? null,
            retirados: dto.retirados ?? null,
            cancelados: dto.cancelados ?? null,
            enFormacion: dto.enFormacion ?? null,
            enProcesoCancelacion: dto.enProcesoCancelacion ?? null,
            participando: dto.participando ?? null,
            fechaCorte: fechaCorte ?? null,
            observacionRevision: normalizeText(dto.observacionRevision),
            alertas: [],
            requiereRevision: false,
            estadoRevision: 'REVISADO',
            importadoPorId: user.id,
            revisadoPorId: user.id,
            revisadoEn: new Date(),
          },
        });

    return {
      id: lb.id,
      matriculados: lb.matriculados,
      retirados: lb.retirados,
      cancelados: lb.cancelados,
      enFormacion: lb.enFormacion,
      enProcesoCancelacion: lb.enProcesoCancelacion,
      participando: lb.participando,
      fechaCorte: lb.fechaCorte ? lb.fechaCorte.toISOString().slice(0, 10) : null,
      observacionRevision: lb.observacionRevision,
      estadoRevision: lb.estadoRevision,
      updatedAt: lb.updatedAt,
    };
  }
}

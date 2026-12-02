import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { isGestionRole } from '../../common/auth/roles.constants';
import { normalizeDocumento, normalizeText, validateSupportUrl } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import {
  CrearAprendizPendienteDto,
  GuardarAnalisisTransversalDto,
  GuardarInformeTransversalDto,
  RegistrarSoporteAnalisisTransversalDto,
  RegistrarSoporteTransversalDto,
  ROLES_INFORME_TRANSVERSAL,
  TIPOS_SOPORTE_TRANSVERSAL_FICHA,
} from './informe-transversal.dto';

const soporteInclude = {
  registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
  revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
};

@Injectable()
export class InformeTransversalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: FichaAccessService,
  ) {}

  // ===========================================================================
  // Informe por ficha e instructor (TRANSVERSAL / COMPLEMENTARIO / ETAPA_PRODUCTIVA)
  // ===========================================================================

  async obtenerPorFicha(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    instructorIdQuery?: string,
  ) {
    const { ficha, periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    const misRoles = await this.access.assertPuedeLeer(user, fichaId, periodoId);

    const esGestion = isGestionRole(user.rolSistema);
    const targetInstructorId = esGestion ? instructorIdQuery : user.id;

    const instructor = targetInstructorId
      ? await this.prisma.usuario.findUnique({
          where: { id: targetInstructorId },
          select: { id: true, nombreCompleto: true, email: true },
        })
      : null;

    if (esGestion && targetInstructorId && !instructor) {
      throw new NotFoundException('Instructor no encontrado.');
    }

    const informe = targetInstructorId
      ? await this.prisma.informeTransversal.findUnique({
          where: {
            fichaId_periodoId_instructorId: {
              fichaId,
              periodoId,
              instructorId: targetInstructorId,
            },
          },
          include: {
            instructor: { select: { id: true, nombreCompleto: true, email: true } },
            aprendicesPendientes: { orderBy: [{ createdAt: 'asc' }, { nombreAprendiz: 'asc' }] },
            soportes: {
              where: { tipoSoporte: { in: [...TIPOS_SOPORTE_TRANSVERSAL_FICHA] } },
              include: soporteInclude,
              orderBy: [{ vigente: 'desc' }, { createdAt: 'desc' }],
            },
          },
        })
      : null;

    const rolesTarget = targetInstructorId
      ? await this.access.rolesEnFicha(targetInstructorId, fichaId, periodoId)
      : [];

    // Informes registrados por OTROS instructores transversales/complementarios/etapa productiva
    // en la misma ficha y periodo (solo lectura para consulta colaborativa).
    const otrosInformesDb = await this.prisma.informeTransversal.findMany({
      where: {
        fichaId,
        periodoId,
        ...(targetInstructorId ? { instructorId: { not: targetInstructorId } } : {}),
      },
      include: {
        instructor: { select: { id: true, nombreCompleto: true, email: true } },
        aprendicesPendientes: { orderBy: [{ createdAt: 'asc' }, { nombreAprendiz: 'asc' }] },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const otrosIds = otrosInformesDb.map((i) => i.instructorId);
    const otrasAsignaciones = otrosIds.length
      ? await this.prisma.asignacionFicha.findMany({
          where: { fichaId, periodoId, activa: true, usuarioId: { in: otrosIds } },
          include: { rol: { select: { codigo: true } } },
        })
      : [];
    const rolesPorOtro = new Map<string, string[]>();
    for (const a of otrasAsignaciones) {
      const list = rolesPorOtro.get(a.usuarioId) ?? [];
      if (!list.includes(a.rol.codigo)) list.push(a.rol.codigo);
      rolesPorOtro.set(a.usuarioId, list);
    }

    const otrosInformes = otrosInformesDb.map((inf) => ({
      id: inf.id,
      instructor: inf.instructor,
      roles: rolesPorOtro.get(inf.instructorId) ?? [],
      cantidadAprendices: inf.cantidadAprendices,
      cantidadInscritos: inf.cantidadInscritos,
      cantidadCertificados: inf.cantidadCertificados,
      cantidadCancelados: inf.cantidadCancelados,
      competencias: inf.competencias,
      observaciones: inf.observaciones,
      estado: inf.estado,
      enviadoEn: inf.enviadoEn,
      createdAt: inf.createdAt,
      updatedAt: inf.updatedAt,
      aprendicesPendientes: inf.aprendicesPendientes.map((a) => ({
        id: a.id,
        tipoDocumentoAprendiz: a.tipoDocumentoAprendiz,
        numeroDocumentoAprendiz: a.numeroDocumentoAprendiz,
        nombreAprendiz: a.nombreAprendiz,
        evidenciasPendientes: a.evidenciasPendientes,
        observaciones: a.observaciones,
        createdAt: a.createdAt,
      })),
    }));

    const puedeEditar =
      user.rolSistema === 'INSTRUCTOR' &&
      misRoles.some((r) => (ROLES_INFORME_TRANSVERSAL as readonly string[]).includes(r)) &&
      periodo.estado === 'ABIERTO';

    return {
      ficha: {
        id: ficha.id,
        numero: ficha.numero,
        programaFormacion: ficha.programaFormacion,
        nivelFormacion: ficha.nivelFormacion,
        jornada: ficha.jornada,
        sede: ficha.sede,
      },
      periodo: {
        id: periodo.id,
        codigo: periodo.codigo,
        nombre: periodo.nombre,
        estado: periodo.estado,
      },
      instructor,
      rolesInstructor: rolesTarget,
      misRoles,
      puedeEditar,
      diligenciado: informe !== null,
      informe: informe
        ? {
            id: informe.id,
            cantidadAprendices: informe.cantidadAprendices,
            cantidadInscritos: informe.cantidadInscritos,
            cantidadCertificados: informe.cantidadCertificados,
            cantidadCancelados: informe.cantidadCancelados,
            competencias: informe.competencias,
            observaciones: informe.observaciones,
            estado: informe.estado,
            enviadoEn: informe.enviadoEn,
            createdAt: informe.createdAt,
            updatedAt: informe.updatedAt,
          }
        : null,
      aprendicesPendientes: (informe?.aprendicesPendientes ?? []).map((a) => ({
        id: a.id,
        tipoDocumentoAprendiz: a.tipoDocumentoAprendiz,
        numeroDocumentoAprendiz: a.numeroDocumentoAprendiz,
        nombreAprendiz: a.nombreAprendiz,
        evidenciasPendientes: a.evidenciasPendientes,
        observaciones: a.observaciones,
        createdAt: a.createdAt,
      })),
      soportesVigentes: (informe?.soportes ?? []).filter((s) => s.vigente),
      historialSoportes: informe?.soportes ?? [],
      otrosInformes,
    };
  }

  private async assertPuedeEditarFicha(user: AuthUser, fichaId: string, periodoId: string) {
    const { periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    await this.access.assertPuedeEditar(user, fichaId, periodoId, ROLES_INFORME_TRANSVERSAL);
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }
  }

  async guardarPorFicha(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: GuardarInformeTransversalDto,
  ) {
    await this.assertPuedeEditarFicha(user, fichaId, periodoId);
    const estadoFinal = dto.estado ?? 'BORRADOR';

    await this.prisma.$transaction(async (tx) => {
      const existente = await tx.informeTransversal.findUnique({
        where: {
          fichaId_periodoId_instructorId: { fichaId, periodoId, instructorId: user.id },
        },
      });
      const enviadoEn =
        estadoFinal === 'ENVIADO' ? (existente?.enviadoEn ?? new Date()) : null;

      await tx.informeTransversal.upsert({
        where: {
          fichaId_periodoId_instructorId: { fichaId, periodoId, instructorId: user.id },
        },
        create: {
          fichaId,
          periodoId,
          instructorId: user.id,
          cantidadAprendices: dto.cantidadAprendices ?? null,
          cantidadInscritos: dto.cantidadInscritos ?? null,
          cantidadCertificados: dto.cantidadCertificados ?? null,
          cantidadCancelados: dto.cantidadCancelados ?? null,
          competencias: normalizeText(dto.competencias),
          observaciones: normalizeText(dto.observaciones),
          estado: estadoFinal,
          enviadoEn,
        },
        update: {
          cantidadAprendices:
            dto.cantidadAprendices === undefined ? undefined : dto.cantidadAprendices,
          cantidadInscritos:
            dto.cantidadInscritos === undefined ? undefined : dto.cantidadInscritos,
          cantidadCertificados:
            dto.cantidadCertificados === undefined ? undefined : dto.cantidadCertificados,
          cantidadCancelados:
            dto.cantidadCancelados === undefined ? undefined : dto.cantidadCancelados,
          competencias:
            dto.competencias === undefined ? undefined : normalizeText(dto.competencias),
          observaciones:
            dto.observaciones === undefined ? undefined : normalizeText(dto.observaciones),
          estado: estadoFinal,
          enviadoEn,
        },
      });
    });

    return this.obtenerPorFicha(user, fichaId, periodoId);
  }

  async eliminarPorFicha(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    informeId: string,
    instructorIdQuery?: string,
  ) {
    await this.access.ensureFichaYPeriodo(fichaId, periodoId);

    const informe = await this.prisma.informeTransversal.findUnique({
      where: { id: informeId },
      select: { id: true, fichaId: true, periodoId: true, instructorId: true },
    });

    if (!informe || informe.fichaId !== fichaId || informe.periodoId !== periodoId) {
      throw new NotFoundException('Informe transversal no encontrado.');
    }

    if (!isGestionRole(user.rolSistema)) {
      if (informe.instructorId !== user.id) {
        throw new ForbiddenException('Solo puede eliminar su propio registro transversal.');
      }
      await this.assertPuedeEditarFicha(user, fichaId, periodoId);
    }

    await this.prisma.informeTransversal.delete({ where: { id: informeId } });
    return this.obtenerPorFicha(user, fichaId, periodoId, instructorIdQuery);
  }

  async agregarAprendizPendiente(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: CrearAprendizPendienteDto,
  ) {
    await this.assertPuedeEditarFicha(user, fichaId, periodoId);
    const numDoc = normalizeDocumento(dto.numeroDocumentoAprendiz);
    if (numDoc.length < 4) {
      throw new BadRequestException('Número de documento inválido.');
    }

    await this.prisma.$transaction(async (tx) => {
      const informe = await tx.informeTransversal.upsert({
        where: {
          fichaId_periodoId_instructorId: { fichaId, periodoId, instructorId: user.id },
        },
        create: { fichaId, periodoId, instructorId: user.id },
        update: { updatedAt: new Date() },
      });

      await tx.aprendizPendienteEvidencia.upsert({
        where: {
          informeTransversalId_tipoDocumentoAprendiz_numeroDocumentoAprendiz: {
            informeTransversalId: informe.id,
            tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
            numeroDocumentoAprendiz: numDoc,
          },
        },
        create: {
          informeTransversalId: informe.id,
          tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
          numeroDocumentoAprendiz: numDoc,
          nombreAprendiz: dto.nombreAprendiz.trim(),
          evidenciasPendientes: dto.evidenciasPendientes.trim(),
          observaciones: normalizeText(dto.observaciones),
        },
        update: {
          nombreAprendiz: dto.nombreAprendiz.trim(),
          evidenciasPendientes: dto.evidenciasPendientes.trim(),
          observaciones: normalizeText(dto.observaciones),
        },
      });
    });

    return this.obtenerPorFicha(user, fichaId, periodoId);
  }

  async eliminarAprendizPendiente(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    itemId: string,
  ) {
    await this.assertPuedeEditarFicha(user, fichaId, periodoId);

    const item = await this.prisma.aprendizPendienteEvidencia.findUnique({
      where: { id: itemId },
      include: {
        informeTransversal: { select: { id: true, fichaId: true, periodoId: true, instructorId: true } },
      },
    });
    if (
      !item ||
      item.informeTransversal.fichaId !== fichaId ||
      item.informeTransversal.periodoId !== periodoId ||
      item.informeTransversal.instructorId !== user.id
    ) {
      throw new NotFoundException('Registro de aprendiz pendiente no encontrado.');
    }

    await this.prisma.aprendizPendienteEvidencia.delete({ where: { id: itemId } });
    return this.obtenerPorFicha(user, fichaId, periodoId);
  }

  async registrarSoporteFicha(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: RegistrarSoporteTransversalDto,
  ) {
    await this.assertPuedeEditarFicha(user, fichaId, periodoId);

    const check = validateSupportUrl(dto.url);
    if (!check.ok) throw new BadRequestException(`Vínculo de soporte inválido: ${check.reason}`);

    await this.prisma.$transaction(async (tx) => {
      const informe = await tx.informeTransversal.upsert({
        where: {
          fichaId_periodoId_instructorId: { fichaId, periodoId, instructorId: user.id },
        },
        create: { fichaId, periodoId, instructorId: user.id },
        update: { updatedAt: new Date() },
      });

      await tx.vinculoSoporte.updateMany({
        where: {
          informeTransversalId: informe.id,
          tipoSoporte: dto.tipoSoporte,
          vigente: true,
        },
        data: { vigente: false },
      });

      await tx.vinculoSoporte.create({
        data: {
          url: check.url,
          tipoSoporte: dto.tipoSoporte,
          descripcion: normalizeText(dto.descripcion),
          periodoId,
          fichaId,
          informeTransversalId: informe.id,
          vigente: true,
          estado: 'PENDIENTE',
          registradoPorId: user.id,
        },
      });
    });

    return this.obtenerPorFicha(user, fichaId, periodoId);
  }

  // ===========================================================================
  // Análisis general por periodo (uno por instructor y periodo)
  // ===========================================================================

  private async tieneRolTransversalEnPeriodo(usuarioId: string, periodoId: string): Promise<boolean> {
    const count = await this.prisma.asignacionFicha.count({
      where: {
        usuarioId,
        periodoId,
        activa: true,
        rol: { codigo: { in: [...ROLES_INFORME_TRANSVERSAL] } },
      },
    });
    return count > 0;
  }

  async obtenerAnalisisPeriodo(
    user: AuthUser,
    periodoId: string,
    instructorIdQuery?: string,
  ) {
    const periodo = await this.prisma.periodoReporte.findUnique({ where: { id: periodoId } });
    if (!periodo) throw new NotFoundException('Periodo no encontrado.');

    const esGestion = isGestionRole(user.rolSistema);
    const targetInstructorId = esGestion ? instructorIdQuery : user.id;

    if (!targetInstructorId) {
      throw new BadRequestException('Debe indicar el parámetro instructorId.');
    }

    const instructor = await this.prisma.usuario.findUnique({
      where: { id: targetInstructorId },
      select: { id: true, nombreCompleto: true, email: true },
    });
    if (!instructor) throw new NotFoundException('Instructor no encontrado.');

    const tieneRol = await this.tieneRolTransversalEnPeriodo(targetInstructorId, periodoId);
    if (!esGestion && !tieneRol) {
      throw new ForbiddenException(
        'No tienes asignaciones transversales, complementarias ni de etapa productiva en este periodo.',
      );
    }

    const analisis = await this.prisma.analisisTransversal.findUnique({
      where: { periodoId_instructorId: { periodoId, instructorId: targetInstructorId } },
      include: {
        soportes: {
          where: { tipoSoporte: 'ANALISIS_TRANSVERSAL' },
          include: soporteInclude,
          orderBy: [{ vigente: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    return {
      periodo: {
        id: periodo.id,
        codigo: periodo.codigo,
        nombre: periodo.nombre,
        estado: periodo.estado,
      },
      instructor,
      puedeEditar: user.rolSistema === 'INSTRUCTOR' && tieneRol && periodo.estado === 'ABIERTO',
      diligenciado: analisis !== null,
      analisis: analisis
        ? {
            id: analisis.id,
            analisisGeneral: analisis.analisisGeneral,
            dificultades: analisis.dificultades,
            recomendaciones: analisis.recomendaciones,
            estado: analisis.estado,
            enviadoEn: analisis.enviadoEn,
            createdAt: analisis.createdAt,
            updatedAt: analisis.updatedAt,
          }
        : null,
      soporteVigente: analisis?.soportes.find((s) => s.vigente) ?? null,
      historialSoportes: analisis?.soportes ?? [],
    };
  }

  async guardarAnalisisPeriodo(
    user: AuthUser,
    periodoId: string,
    dto: GuardarAnalisisTransversalDto,
  ) {
    const periodo = await this.prisma.periodoReporte.findUnique({ where: { id: periodoId } });
    if (!periodo) throw new NotFoundException('Periodo no encontrado.');
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }
    if (!(await this.tieneRolTransversalEnPeriodo(user.id, periodoId))) {
      throw new ForbiddenException(
        'Solo instructores con rol Transversal, Complementario o Etapa Productiva pueden diligenciar este análisis.',
      );
    }

    const estadoFinal = dto.estado ?? 'BORRADOR';
    const existente = await this.prisma.analisisTransversal.findUnique({
      where: { periodoId_instructorId: { periodoId, instructorId: user.id } },
    });
    const enviadoEn = estadoFinal === 'ENVIADO' ? (existente?.enviadoEn ?? new Date()) : null;

    await this.prisma.analisisTransversal.upsert({
      where: { periodoId_instructorId: { periodoId, instructorId: user.id } },
      create: {
        periodoId,
        instructorId: user.id,
        analisisGeneral: normalizeText(dto.analisisGeneral),
        dificultades: normalizeText(dto.dificultades),
        recomendaciones: normalizeText(dto.recomendaciones),
        estado: estadoFinal,
        enviadoEn,
      },
      update: {
        analisisGeneral:
          dto.analisisGeneral === undefined ? undefined : normalizeText(dto.analisisGeneral),
        dificultades:
          dto.dificultades === undefined ? undefined : normalizeText(dto.dificultades),
        recomendaciones:
          dto.recomendaciones === undefined ? undefined : normalizeText(dto.recomendaciones),
        estado: estadoFinal,
        enviadoEn,
      },
    });

    return this.obtenerAnalisisPeriodo(user, periodoId);
  }

  async registrarSoporteAnalisisPeriodo(
    user: AuthUser,
    periodoId: string,
    dto: RegistrarSoporteAnalisisTransversalDto,
  ) {
    const periodo = await this.prisma.periodoReporte.findUnique({ where: { id: periodoId } });
    if (!periodo) throw new NotFoundException('Periodo no encontrado.');
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }
    if (!(await this.tieneRolTransversalEnPeriodo(user.id, periodoId))) {
      throw new ForbiddenException(
        'Solo instructores con rol Transversal, Complementario o Etapa Productiva pueden registrar este soporte.',
      );
    }

    const check = validateSupportUrl(dto.url);
    if (!check.ok) throw new BadRequestException(`Vínculo de soporte inválido: ${check.reason}`);

    await this.prisma.$transaction(async (tx) => {
      const analisis = await tx.analisisTransversal.upsert({
        where: { periodoId_instructorId: { periodoId, instructorId: user.id } },
        create: { periodoId, instructorId: user.id },
        update: { updatedAt: new Date() },
      });

      await tx.vinculoSoporte.updateMany({
        where: {
          analisisTransversalId: analisis.id,
          tipoSoporte: 'ANALISIS_TRANSVERSAL',
          vigente: true,
        },
        data: { vigente: false },
      });

      await tx.vinculoSoporte.create({
        data: {
          url: check.url,
          tipoSoporte: 'ANALISIS_TRANSVERSAL',
          descripcion: normalizeText(dto.descripcion),
          periodoId,
          fichaId: null,
          analisisTransversalId: analisis.id,
          vigente: true,
          estado: 'PENDIENTE',
          registradoPorId: user.id,
        },
      });
    });

    return this.obtenerAnalisisPeriodo(user, periodoId);
  }
}

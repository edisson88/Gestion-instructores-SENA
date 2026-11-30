import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { normalizeDocumento, normalizeText, validateSupportUrl } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import {
  CrearCondicionamientoDto,
  CrearReporteCancelacionDto,
  GuardarInformeVoceroDto,
  RegistrarSoporteVoceroDto,
  TIPOS_SOPORTE_VOCERO,
} from './informe-vocero.dto';

const soporteInclude = {
  registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
  revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
};

@Injectable()
export class InformeVoceroService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: FichaAccessService,
  ) {}

  async obtener(user: AuthUser, fichaId: string, periodoId: string) {
    const { ficha, periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    const misRoles = await this.access.assertPuedeLeer(user, fichaId, periodoId);

    const informe = await this.prisma.informeVocero.findUnique({
      where: { fichaId_periodoId: { fichaId, periodoId } },
      include: {
        registradoPor: { select: { id: true, nombreCompleto: true } },
        actualizadoPor: { select: { id: true, nombreCompleto: true } },
        reportesCancelacion: { orderBy: [{ createdAt: 'asc' }, { nombreAprendiz: 'asc' }] },
        condicionamientos: { orderBy: [{ createdAt: 'asc' }, { nombreAprendiz: 'asc' }] },
        analisis: true,
        soportes: {
          where: { tipoSoporte: { in: [...TIPOS_SOPORTE_VOCERO] } },
          include: soporteInclude,
          orderBy: [{ vigente: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    const soportesVigentes = (informe?.soportes ?? []).filter((s) => s.vigente);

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
      misRoles,
      puedeEditar:
        user.rolSistema === 'INSTRUCTOR' &&
        misRoles.includes('VOCERO') &&
        periodo.estado === 'ABIERTO',
      diligenciado: informe !== null,
      informe: informe
        ? {
            id: informe.id,
            cantidadAprendices: informe.cantidadAprendices,
            cantidadActivos: informe.cantidadActivos,
            observacionesGenerales: informe.observacionesGenerales,
            estado: informe.estado,
            enviadoEn: informe.enviadoEn,
            registradoPor: informe.registradoPor,
            actualizadoPor: informe.actualizadoPor,
            createdAt: informe.createdAt,
            updatedAt: informe.updatedAt,
          }
        : null,
      analisis: informe?.analisis
        ? {
            id: informe.analisis.id,
            fortalezas: informe.analisis.fortalezas,
            dificultades: informe.analisis.dificultades,
            acciones: informe.analisis.acciones,
            analisisGeneral: informe.analisis.analisisGeneral,
            updatedAt: informe.analisis.updatedAt,
          }
        : null,
      reportesCancelacion: (informe?.reportesCancelacion ?? []).map((r) => ({
        id: r.id,
        tipoDocumentoAprendiz: r.tipoDocumentoAprendiz,
        numeroDocumentoAprendiz: r.numeroDocumentoAprendiz,
        nombreAprendiz: r.nombreAprendiz,
        motivo: r.motivo,
        fechaReporte: r.fechaReporte ? r.fechaReporte.toISOString().slice(0, 10) : null,
        observaciones: r.observaciones,
        createdAt: r.createdAt,
      })),
      condicionamientos: (informe?.condicionamientos ?? []).map((c) => ({
        id: c.id,
        tipoDocumentoAprendiz: c.tipoDocumentoAprendiz,
        numeroDocumentoAprendiz: c.numeroDocumentoAprendiz,
        nombreAprendiz: c.nombreAprendiz,
        descripcion: c.descripcion,
        fechaCondicionamiento: c.fechaCondicionamiento
          ? c.fechaCondicionamiento.toISOString().slice(0, 10)
          : null,
        observaciones: c.observaciones,
        createdAt: c.createdAt,
      })),
      soportesVigentes,
      historialSoportes: informe?.soportes ?? [],
    };
  }

  private async assertVoceroYPeriodoAbierto(user: AuthUser, fichaId: string, periodoId: string) {
    const { periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    await this.access.assertPuedeEditar(user, fichaId, periodoId, ['VOCERO']);
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }
  }

  async guardar(user: AuthUser, fichaId: string, periodoId: string, dto: GuardarInformeVoceroDto) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);
    const estadoFinal = dto.estado ?? 'BORRADOR';

    await this.prisma.$transaction(async (tx) => {
      const existente = await tx.informeVocero.findUnique({
        where: { fichaId_periodoId: { fichaId, periodoId } },
      });

      const enviadoEn =
        estadoFinal === 'ENVIADO' ? (existente?.enviadoEn ?? new Date()) : null;

      const informe = await tx.informeVocero.upsert({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        create: {
          fichaId,
          periodoId,
          cantidadAprendices: dto.cantidadAprendices ?? null,
          cantidadActivos: dto.cantidadActivos ?? null,
          observacionesGenerales: normalizeText(dto.observacionesGenerales),
          estado: estadoFinal,
          enviadoEn,
          registradoPorId: user.id,
          actualizadoPorId: user.id,
        },
        update: {
          cantidadAprendices:
            dto.cantidadAprendices === undefined ? undefined : dto.cantidadAprendices,
          cantidadActivos: dto.cantidadActivos === undefined ? undefined : dto.cantidadActivos,
          observacionesGenerales:
            dto.observacionesGenerales === undefined
              ? undefined
              : normalizeText(dto.observacionesGenerales),
          estado: estadoFinal,
          enviadoEn,
          actualizadoPorId: user.id,
        },
      });

      if (dto.analisis !== undefined && dto.analisis !== null) {
        const a = dto.analisis;
        await tx.analisisVocero.upsert({
          where: { informeVoceroId: informe.id },
          create: {
            informeVoceroId: informe.id,
            fortalezas: normalizeText(a.fortalezas),
            dificultades: normalizeText(a.dificultades),
            acciones: normalizeText(a.acciones),
            analisisGeneral: normalizeText(a.analisisGeneral),
          },
          update: {
            fortalezas: a.fortalezas === undefined ? undefined : normalizeText(a.fortalezas),
            dificultades: a.dificultades === undefined ? undefined : normalizeText(a.dificultades),
            acciones: a.acciones === undefined ? undefined : normalizeText(a.acciones),
            analisisGeneral:
              a.analisisGeneral === undefined ? undefined : normalizeText(a.analisisGeneral),
          },
        });
      }
    });

    return this.obtener(user, fichaId, periodoId);
  }

  async agregarCancelacion(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: CrearReporteCancelacionDto,
  ) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);
    const numDoc = normalizeDocumento(dto.numeroDocumentoAprendiz);
    if (numDoc.length < 4) {
      throw new BadRequestException('Número de documento inválido.');
    }
    const fechaReporte = dto.fechaReporte ? new Date(`${dto.fechaReporte}T00:00:00Z`) : null;

    await this.prisma.$transaction(async (tx) => {
      const informe = await tx.informeVocero.upsert({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        create: { fichaId, periodoId, registradoPorId: user.id, actualizadoPorId: user.id },
        update: { actualizadoPorId: user.id },
      });

      await tx.reporteCancelacion.upsert({
        where: {
          informeVoceroId_tipoDocumentoAprendiz_numeroDocumentoAprendiz: {
            informeVoceroId: informe.id,
            tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
            numeroDocumentoAprendiz: numDoc,
          },
        },
        create: {
          informeVoceroId: informe.id,
          tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
          numeroDocumentoAprendiz: numDoc,
          nombreAprendiz: dto.nombreAprendiz.trim(),
          motivo: dto.motivo.trim(),
          fechaReporte,
          observaciones: normalizeText(dto.observaciones),
        },
        update: {
          nombreAprendiz: dto.nombreAprendiz.trim(),
          motivo: dto.motivo.trim(),
          fechaReporte,
          observaciones: normalizeText(dto.observaciones),
        },
      });
    });

    return this.obtener(user, fichaId, periodoId);
  }

  async eliminarCancelacion(user: AuthUser, fichaId: string, periodoId: string, itemId: string) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);

    const item = await this.prisma.reporteCancelacion.findUnique({
      where: { id: itemId },
      include: { informeVocero: { select: { id: true, fichaId: true, periodoId: true } } },
    });
    if (
      !item ||
      item.informeVocero.fichaId !== fichaId ||
      item.informeVocero.periodoId !== periodoId
    ) {
      throw new NotFoundException('Registro de cancelación no encontrado en esta ficha/periodo.');
    }

    await this.prisma.$transaction([
      this.prisma.reporteCancelacion.delete({ where: { id: itemId } }),
      this.prisma.informeVocero.update({
        where: { id: item.informeVocero.id },
        data: { actualizadoPorId: user.id },
      }),
    ]);

    return this.obtener(user, fichaId, periodoId);
  }

  async agregarCondicionamiento(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: CrearCondicionamientoDto,
  ) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);
    const numDoc = normalizeDocumento(dto.numeroDocumentoAprendiz);
    if (numDoc.length < 4) {
      throw new BadRequestException('Número de documento inválido.');
    }
    const fechaCond = dto.fechaCondicionamiento
      ? new Date(`${dto.fechaCondicionamiento}T00:00:00Z`)
      : null;

    await this.prisma.$transaction(async (tx) => {
      const informe = await tx.informeVocero.upsert({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        create: { fichaId, periodoId, registradoPorId: user.id, actualizadoPorId: user.id },
        update: { actualizadoPorId: user.id },
      });

      await tx.condicionamientoPendiente.upsert({
        where: {
          informeVoceroId_tipoDocumentoAprendiz_numeroDocumentoAprendiz: {
            informeVoceroId: informe.id,
            tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
            numeroDocumentoAprendiz: numDoc,
          },
        },
        create: {
          informeVoceroId: informe.id,
          tipoDocumentoAprendiz: dto.tipoDocumentoAprendiz,
          numeroDocumentoAprendiz: numDoc,
          nombreAprendiz: dto.nombreAprendiz.trim(),
          descripcion: dto.descripcion.trim(),
          fechaCondicionamiento: fechaCond,
          observaciones: normalizeText(dto.observaciones),
        },
        update: {
          nombreAprendiz: dto.nombreAprendiz.trim(),
          descripcion: dto.descripcion.trim(),
          fechaCondicionamiento: fechaCond,
          observaciones: normalizeText(dto.observaciones),
        },
      });
    });

    return this.obtener(user, fichaId, periodoId);
  }

  async eliminarCondicionamiento(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    itemId: string,
  ) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);

    const item = await this.prisma.condicionamientoPendiente.findUnique({
      where: { id: itemId },
      include: { informeVocero: { select: { id: true, fichaId: true, periodoId: true } } },
    });
    if (
      !item ||
      item.informeVocero.fichaId !== fichaId ||
      item.informeVocero.periodoId !== periodoId
    ) {
      throw new NotFoundException('Condicionamiento no encontrado en esta ficha/periodo.');
    }

    await this.prisma.$transaction([
      this.prisma.condicionamientoPendiente.delete({ where: { id: itemId } }),
      this.prisma.informeVocero.update({
        where: { id: item.informeVocero.id },
        data: { actualizadoPorId: user.id },
      }),
    ]);

    return this.obtener(user, fichaId, periodoId);
  }

  async registrarSoporte(
    user: AuthUser,
    fichaId: string,
    periodoId: string,
    dto: RegistrarSoporteVoceroDto,
  ) {
    await this.assertVoceroYPeriodoAbierto(user, fichaId, periodoId);

    const check = validateSupportUrl(dto.url);
    if (!check.ok) throw new BadRequestException(`Vínculo de soporte inválido: ${check.reason}`);

    await this.prisma.$transaction(async (tx) => {
      const informe = await tx.informeVocero.upsert({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        create: { fichaId, periodoId, registradoPorId: user.id, actualizadoPorId: user.id },
        update: { actualizadoPorId: user.id },
      });

      await tx.vinculoSoporte.updateMany({
        where: {
          informeVoceroId: informe.id,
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
          informeVoceroId: informe.id,
          vigente: true,
          estado: 'PENDIENTE',
          registradoPorId: user.id,
        },
      });
    });

    return this.obtener(user, fichaId, periodoId);
  }
}

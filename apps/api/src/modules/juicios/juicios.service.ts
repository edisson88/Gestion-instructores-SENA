import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { ROLES_FICHA } from '../../common/auth/roles.constants';
import { normalizeText, validateSupportUrl } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { GuardarJuicioEvaluativoDto } from './juicios.dto';

const soporteInclude = {
  registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
  revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
};

@Injectable()
export class JuiciosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: FichaAccessService,
  ) {}

  async obtener(user: AuthUser, fichaId: string, periodoId: string) {
    const { ficha, periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    const misRoles = await this.access.assertPuedeLeer(user, fichaId, periodoId);

    const juicio = await this.prisma.juicioEvaluativo.findUnique({
      where: { fichaId_periodoId: { fichaId, periodoId } },
      include: {
        registradoPor: { select: { id: true, nombreCompleto: true } },
        actualizadoPor: { select: { id: true, nombreCompleto: true } },
        soportes: {
          where: { tipoSoporte: 'REPORTE_JUICIOS_SOFIA' },
          include: soporteInclude,
          orderBy: [{ vigente: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    const soporteVigente = juicio?.soportes.find((s) => s.vigente) ?? null;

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
      puedeEditar: user.rolSistema === 'INSTRUCTOR' && misRoles.length > 0 && periodo.estado === 'ABIERTO',
      diligenciado: juicio !== null,
      juicio: juicio
        ? {
            id: juicio.id,
            fechaCorte: juicio.fechaCorte ? juicio.fechaCorte.toISOString().slice(0, 10) : null,
            cantidadEvaluados: juicio.cantidadEvaluados,
            cantidadJuiciosCompletos: juicio.cantidadJuiciosCompletos,
            cantidadJuiciosPendientes: juicio.cantidadJuiciosPendientes,
            observaciones: juicio.observaciones,
            estado: juicio.estado,
            enviadoEn: juicio.enviadoEn,
            registradoPor: juicio.registradoPor,
            actualizadoPor: juicio.actualizadoPor,
            createdAt: juicio.createdAt,
            updatedAt: juicio.updatedAt,
          }
        : null,
      soporteVigente,
      historialSoportes: juicio?.soportes ?? [],
    };
  }

  /**
   * Guarda (crea o actualiza) el registro de Juicios Evaluativos SOFIA Plus.
   * Supuesto de dominio: cualquier instructor asignado activamente a la ficha
   * en el periodo (VOCERO o TRANSVERSAL) puede diligenciarlo; la API rechaza
   * a instructores no asignados y a periodos cerrados.
   */
  async guardar(user: AuthUser, fichaId: string, periodoId: string, dto: GuardarJuicioEvaluativoDto) {
    const { periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    await this.access.assertPuedeEditar(user, fichaId, periodoId, ROLES_FICHA);

    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo de reporte está cerrado y no admite ediciones.');
    }

    let urlValidada: string | null = null;
    if (dto.urlSoporte !== undefined && dto.urlSoporte !== null && dto.urlSoporte.trim() !== '') {
      const check = validateSupportUrl(dto.urlSoporte);
      if (!check.ok) throw new BadRequestException(`Vínculo de soporte inválido: ${check.reason}`);
      urlValidada = check.url;
    }

    const estadoFinal = dto.estado ?? 'BORRADOR';
    const fechaCorte = dto.fechaCorte ? new Date(`${dto.fechaCorte}T00:00:00Z`) : null;

    await this.prisma.$transaction(async (tx) => {
      const existente = await tx.juicioEvaluativo.findUnique({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        include: {
          soportes: { where: { tipoSoporte: 'REPORTE_JUICIOS_SOFIA', vigente: true } },
        },
      });

      const enviadoEn =
        estadoFinal === 'ENVIADO' ? (existente?.enviadoEn ?? new Date()) : null;

      const juicio = await tx.juicioEvaluativo.upsert({
        where: { fichaId_periodoId: { fichaId, periodoId } },
        create: {
          fichaId,
          periodoId,
          fechaCorte,
          cantidadEvaluados: dto.cantidadEvaluados ?? null,
          cantidadJuiciosCompletos: dto.cantidadJuiciosCompletos ?? null,
          cantidadJuiciosPendientes: dto.cantidadJuiciosPendientes ?? null,
          observaciones: normalizeText(dto.observaciones),
          estado: estadoFinal,
          enviadoEn,
          registradoPorId: user.id,
          actualizadoPorId: user.id,
        },
        update: {
          fechaCorte: dto.fechaCorte === undefined ? undefined : fechaCorte,
          cantidadEvaluados: dto.cantidadEvaluados === undefined ? undefined : dto.cantidadEvaluados,
          cantidadJuiciosCompletos:
            dto.cantidadJuiciosCompletos === undefined ? undefined : dto.cantidadJuiciosCompletos,
          cantidadJuiciosPendientes:
            dto.cantidadJuiciosPendientes === undefined ? undefined : dto.cantidadJuiciosPendientes,
          observaciones: dto.observaciones === undefined ? undefined : normalizeText(dto.observaciones),
          estado: estadoFinal,
          enviadoEn,
          actualizadoPorId: user.id,
        },
      });

      if (urlValidada) {
        const vigenteActual = existente?.soportes[0];
        const cambioUrl = !vigenteActual || vigenteActual.url !== urlValidada;
        if (cambioUrl) {
          if (vigenteActual) {
            await tx.vinculoSoporte.updateMany({
              where: {
                juicioEvaluativoId: juicio.id,
                tipoSoporte: 'REPORTE_JUICIOS_SOFIA',
                vigente: true,
              },
              data: { vigente: false },
            });
          }
          await tx.vinculoSoporte.create({
            data: {
              url: urlValidada,
              tipoSoporte: 'REPORTE_JUICIOS_SOFIA',
              descripcion: normalizeText(dto.descripcionSoporte),
              periodoId,
              fichaId,
              juicioEvaluativoId: juicio.id,
              vigente: true,
              estado: 'PENDIENTE',
              registradoPorId: user.id,
            },
          });
        } else if (dto.descripcionSoporte !== undefined) {
          await tx.vinculoSoporte.update({
            where: { id: vigenteActual.id },
            data: { descripcion: normalizeText(dto.descripcionSoporte) },
          });
        }
      }
    });

    return this.obtener(user, fichaId, periodoId);
  }
}

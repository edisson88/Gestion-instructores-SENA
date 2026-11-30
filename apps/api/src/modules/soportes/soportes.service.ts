import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { ROLES_FICHA } from '../../common/auth/roles.constants';
import { normalizeText, validateSupportUrl } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { CrearSoporteDto, RevisarSoporteDto } from './soportes.dto';

const soporteSelect = {
  id: true,
  url: true,
  tipoSoporte: true,
  descripcion: true,
  periodoId: true,
  fichaId: true,
  vigente: true,
  estado: true,
  revisadoEn: true,
  observacionRevision: true,
  createdAt: true,
  updatedAt: true,
  registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
  revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
};

@Injectable()
export class SoportesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: FichaAccessService,
  ) { }

  async registrarEnFicha(user: AuthUser, fichaId: string, periodoId: string, dto: CrearSoporteDto) {
    const { periodo } = await this.access.ensureFichaYPeriodo(fichaId, periodoId);
    await this.access.assertPuedeEditar(user, fichaId, periodoId, ROLES_FICHA);
    if (periodo.estado !== 'ABIERTO') {
      throw new BadRequestException('El periodo está cerrado.');
    }

    const check = validateSupportUrl(dto.url);
    if (!check.ok) throw new BadRequestException(check.reason);

    return this.prisma.$transaction(async (tx) => {
      let juicioId: string | null = null;
      if (dto.tipoSoporte === 'REPORTE_JUICIOS_SOFIA') {
        const juicio = await tx.juicioEvaluativo.upsert({
          where: { fichaId_periodoId: { fichaId, periodoId } },
          create: { fichaId, periodoId, registradoPorId: user.id, actualizadoPorId: user.id },
          update: { actualizadoPorId: user.id },
        });
        juicioId = juicio.id;
      }

      await tx.vinculoSoporte.updateMany({
        where: { fichaId, periodoId, tipoSoporte: dto.tipoSoporte, vigente: true },
        data: { vigente: false },
      });

      return tx.vinculoSoporte.create({
        data: {
          url: check.url,
          tipoSoporte: dto.tipoSoporte,
          descripcion: normalizeText(dto.descripcion),
          periodoId,
          fichaId,
          juicioEvaluativoId: juicioId,
          vigente: true,
          estado: 'PENDIENTE',
          registradoPorId: user.id,
        },
        select: soporteSelect,
      });
    });
  }

  async revisar(actor: AuthUser, id: string, dto: RevisarSoporteDto) {
    const soporte = await this.prisma.vinculoSoporte.findUnique({ where: { id } });
    if (!soporte) throw new NotFoundException('Vínculo de soporte no encontrado.');

    const obs = normalizeText(dto.observacionRevision);
    if (dto.estado === 'DEVUELTO' && (!obs || obs.length < 5)) {
      throw new BadRequestException('Al devolver un soporte debe indicar una observación (mínimo 5 caracteres).');
    }

    return this.prisma.vinculoSoporte.update({
      where: { id },
      data: {
        estado: dto.estado,
        observacionRevision: obs,
        revisadoPorId: actor.id,
        revisadoEn: new Date(),
      },
      select: soporteSelect,
    });
  }
}

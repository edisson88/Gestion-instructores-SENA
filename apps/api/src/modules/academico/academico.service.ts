import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeText } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import type { Prisma } from '../../generated/prisma/client';
import type { RolAsignacion } from '../../generated/prisma/enums';
import {
  ActualizarFichaDto,
  ActualizarPeriodoDto,
  CrearAsignacionDto,
  CrearFichaDto,
  CrearPeriodoDto,
} from './academico.dto';

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';
}

@Injectable()
export class AcademicoService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------- Periodos ----------------
  listarPeriodos() {
    return this.prisma.periodoReporte.findMany({ orderBy: { fechaInicio: 'desc' } });
  }

  async crearPeriodo(dto: CrearPeriodoDto) {
    const inicio = new Date(`${dto.fechaInicio}T00:00:00Z`);
    const fin = new Date(`${dto.fechaFin}T00:00:00Z`);
    if (fin < inicio) throw new BadRequestException('La fecha de fin debe ser posterior a la de inicio.');
    try {
      return await this.prisma.periodoReporte.create({
        data: { codigo: dto.codigo.trim(), nombre: dto.nombre.trim(), fechaInicio: inicio, fechaFin: fin },
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('Ya existe un periodo con ese código.');
      throw e;
    }
  }

  async actualizarPeriodo(id: string, dto: ActualizarPeriodoDto) {
    await this.prisma.periodoReporte.findUniqueOrThrow({ where: { id } }).catch(() => {
      throw new NotFoundException('Periodo no encontrado.');
    });
    return this.prisma.periodoReporte.update({ where: { id }, data: { estado: dto.estado } });
  }

  // ---------------- Fichas ----------------
  listarFichas(q?: string) {
    const where: Prisma.FichaWhereInput = q?.trim()
      ? {
          OR: [
            { numero: { contains: q.trim() } },
            { programaFormacion: { contains: q.trim(), mode: 'insensitive' } },
          ],
        }
      : {};
    return this.prisma.ficha.findMany({ where, orderBy: { numero: 'asc' }, take: 1000 });
  }

  async crearFicha(dto: CrearFichaDto) {
    try {
      return await this.prisma.ficha.create({
        data: {
          numero: dto.numero.trim(),
          programaFormacion: dto.programaFormacion.trim(),
          nivelFormacion: normalizeText(dto.nivelFormacion),
          jornada: normalizeText(dto.jornada),
          sede: normalizeText(dto.sede),
        },
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('Ya existe una ficha con ese número.');
      throw e;
    }
  }

  async actualizarFicha(id: string, dto: ActualizarFichaDto) {
    const ficha = await this.prisma.ficha.findUnique({ where: { id } });
    if (!ficha) throw new NotFoundException('Ficha no encontrada.');
    return this.prisma.ficha.update({ where: { id }, data: { estado: dto.estado } });
  }

  // ---------------- Asignaciones ----------------
  listarAsignaciones(filtro: { periodoId?: string; fichaId?: string; usuarioId?: string }) {
    return this.prisma.asignacionFicha.findMany({
      where: { periodoId: filtro.periodoId, fichaId: filtro.fichaId, usuarioId: filtro.usuarioId },
      include: {
        usuario: { select: { id: true, nombreCompleto: true, email: true } },
        ficha: { select: { id: true, numero: true, programaFormacion: true } },
        periodo: { select: { id: true, codigo: true } },
      },
      orderBy: [{ ficha: { numero: 'asc' } }, { rol: 'asc' }],
    });
  }

  async crearAsignacion(actor: AuthUser, dto: CrearAsignacionDto, tx: Prisma.TransactionClient = this.prisma) {
    const [usuario, ficha, periodo] = await Promise.all([
      tx.usuario.findUnique({ where: { id: dto.usuarioId } }),
      tx.ficha.findUnique({ where: { id: dto.fichaId } }),
      tx.periodoReporte.findUnique({ where: { id: dto.periodoId } }),
    ]);
    if (!usuario) throw new NotFoundException('Usuario no encontrado.');
    if (!ficha) throw new NotFoundException('Ficha no encontrada.');
    if (!periodo) throw new NotFoundException('Periodo no encontrado.');
    if (usuario.rolSistema !== 'INSTRUCTOR') {
      throw new BadRequestException('Solo se asignan fichas a cuentas de instructor.');
    }
    if (usuario.id === actor.id) throw new BadRequestException('No puede asignarse roles a sí mismo.');
    await this.assertVoceroUnico(tx, dto.fichaId, dto.periodoId, dto.rol, dto.usuarioId);

    return tx.asignacionFicha.upsert({
      where: {
        usuarioId_fichaId_periodoId_rol: {
          usuarioId: dto.usuarioId,
          fichaId: dto.fichaId,
          periodoId: dto.periodoId,
          rol: dto.rol,
        },
      },
      create: { ...dto, asignadaPorId: actor.id },
      update: { activa: true, asignadaPorId: actor.id },
    });
  }

  async actualizarAsignacion(id: string, activa: boolean) {
    const a = await this.prisma.asignacionFicha.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Asignación no encontrada.');
    if (activa) await this.assertVoceroUnico(this.prisma, a.fichaId, a.periodoId, a.rol, a.usuarioId);
    return this.prisma.asignacionFicha.update({ where: { id }, data: { activa } });
  }

  /** Supuesto de dominio: una ficha tiene un único vocero activo por periodo. */
  private async assertVoceroUnico(
    tx: Prisma.TransactionClient,
    fichaId: string,
    periodoId: string,
    rol: RolAsignacion,
    usuarioId: string,
  ) {
    if (rol !== 'VOCERO') return;
    const otro = await tx.asignacionFicha.findFirst({
      where: { fichaId, periodoId, rol: 'VOCERO', activa: true, usuarioId: { not: usuarioId } },
      include: { usuario: { select: { nombreCompleto: true } } },
    });
    if (otro) {
      throw new ConflictException(
        `La ficha ya tiene vocero activo en el periodo (${otro.usuario.nombreCompleto}). Desactive esa asignación primero.`,
      );
    }
  }
}

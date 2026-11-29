import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../../common/security/password';
import { normalizeDocumento, normalizeEmail, normalizeText } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuarios.dto';
import type { Prisma } from '../../generated/prisma/client';

export const usuarioPublicSelect = {
  id: true,
  email: true,
  nombreCompleto: true,
  rolSistema: true,
  estado: true,
  debeCambiarPassword: true,
  ultimoAcceso: true,
  createdAt: true,
  updatedAt: true,
  perfilInstructor: {
    select: { tipoDocumento: true, numeroDocumento: true, telefono: true, areaFormacion: true },
  },
} satisfies Prisma.UsuarioSelect;

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  listar(filtro: { rol?: string; q?: string }) {
    const where: Prisma.UsuarioWhereInput = {};
    if (filtro.rol === 'COORDINACION' || filtro.rol === 'INSTRUCTOR') where.rolSistema = filtro.rol;
    if (filtro.q?.trim()) {
      const q = filtro.q.trim();
      where.OR = [
        { nombreCompleto: { contains: q, mode: 'insensitive' } },
        { email: { contains: q.toLowerCase() } },
        { perfilInstructor: { numeroDocumento: { contains: normalizeDocumento(q) } } },
      ];
    }
    return this.prisma.usuario.findMany({
      where,
      select: usuarioPublicSelect,
      orderBy: { nombreCompleto: 'asc' },
      take: 500,
    });
  }

  async crear(actor: AuthUser, dto: CrearUsuarioDto) {
    const policy = validatePasswordPolicy(dto.passwordTemporal);
    if (policy) throw new BadRequestException(policy);
    if (dto.rolSistema === 'INSTRUCTOR' && !dto.perfil) {
      throw new BadRequestException('Para un instructor se requiere tipo y número de documento.');
    }
    const email = normalizeEmail(dto.email);
    await this.assertSinDuplicados(email, dto.perfil);

    return this.prisma.usuario.create({
      data: {
        email,
        nombreCompleto: dto.nombreCompleto.trim(),
        rolSistema: dto.rolSistema,
        passwordHash: await hashPassword(dto.passwordTemporal),
        debeCambiarPassword: true,
        creadoPorId: actor.id,
        perfilInstructor: dto.perfil
          ? {
              create: {
                tipoDocumento: dto.perfil.tipoDocumento,
                numeroDocumento: normalizeDocumento(dto.perfil.numeroDocumento),
                telefono: normalizeText(dto.perfil.telefono),
                areaFormacion: normalizeText(dto.perfil.areaFormacion),
              },
            }
          : undefined,
      },
      select: usuarioPublicSelect,
    });
  }

  async actualizar(actor: AuthUser, id: string, dto: ActualizarUsuarioDto) {
    if (id === actor.id && (dto.rolSistema !== undefined || dto.estado !== undefined)) {
      // Nadie modifica su propio rol ni su propio estado.
      throw new ForbiddenException('No puede modificar su propio rol ni el estado de su cuenta.');
    }
    await this.getOrThrow(id);
    const usuario = await this.prisma.usuario.update({
      where: { id },
      data: {
        estado: dto.estado,
        rolSistema: dto.rolSistema,
        nombreCompleto: dto.nombreCompleto?.trim(),
      },
      select: usuarioPublicSelect,
    });
    if (dto.estado === 'INACTIVO') await this.revocarSesiones(id);
    return usuario;
  }

  async asignarPasswordTemporal(actor: AuthUser, id: string, password: string) {
    if (id === actor.id) throw new ForbiddenException('Use "cambiar contraseña" para su propia cuenta.');
    const policy = validatePasswordPolicy(password);
    if (policy) throw new BadRequestException(policy);
    await this.getOrThrow(id);
    await this.prisma.usuario.update({
      where: { id },
      data: { passwordHash: await hashPassword(password), debeCambiarPassword: true },
    });
    await this.revocarSesiones(id);
    return { ok: true };
  }

  async assertSinDuplicados(
    email: string,
    perfil?: { tipoDocumento: string; numeroDocumento: string },
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    const existeEmail = await tx.usuario.findUnique({ where: { email } });
    if (existeEmail) throw new ConflictException('Ya existe una cuenta con ese correo.');
    if (perfil) {
      const existeDoc = await tx.perfilInstructor.findFirst({
        where: { numeroDocumento: normalizeDocumento(perfil.numeroDocumento) },
      });
      if (existeDoc) throw new ConflictException('Ya existe un instructor con ese número de documento.');
    }
  }

  private async getOrThrow(id: string) {
    const u = await this.prisma.usuario.findUnique({ where: { id } });
    if (!u) throw new NotFoundException('Usuario no encontrado.');
    return u;
  }

  private revocarSesiones(usuarioId: string) {
    return this.prisma.sesion.updateMany({
      where: { usuarioId, revocadaEn: null },
      data: { revocadaEn: new Date() },
    });
  }
}

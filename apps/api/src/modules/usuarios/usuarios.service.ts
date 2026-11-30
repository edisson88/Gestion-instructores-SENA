import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../../common/security/password';
import { normalizeDocumento, normalizeEmail, normalizeText } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { ROLES_SISTEMA, type CodigoRolSistema } from '../../common/auth/roles.constants';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuarios.dto';
import type { Prisma } from '../../generated/prisma/client';

export const usuarioPublicSelect = {
  id: true,
  email: true,
  nombreCompleto: true,
  rolSistema: { select: { id: true, codigo: true, nombre: true } },
  estado: true,
  debeCambiarPassword: true,
  ultimoAcceso: true,
  createdAt: true,
  updatedAt: true,
  perfilInstructor: {
    select: { tipoDocumento: true, numeroDocumento: true, telefono: true, areaFormacion: true, rolFuente: true },
  },
} satisfies Prisma.UsuarioSelect;

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  async obtenerRolSistema(codigo: CodigoRolSistema, tx: Prisma.TransactionClient = this.prisma) {
    const rol = await tx.rol.findFirst({ where: { codigo, ambito: 'SISTEMA', activo: true } });
    if (!rol) throw new BadRequestException(`Rol de sistema inválido o inactivo: ${codigo}`);
    return rol;
  }

  listar(filtro: { rol?: string; q?: string }) {
    const where: Prisma.UsuarioWhereInput = {};
    if (filtro.rol && (ROLES_SISTEMA as readonly string[]).includes(filtro.rol)) {
      where.rolSistema = { codigo: filtro.rol };
    }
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
    if (dto.rolSistema === 'ADMIN' && actor.rolSistema !== 'ADMIN') {
      throw new ForbiddenException('Solo un ADMIN puede crear cuentas con rol ADMIN.');
    }
    const policy = validatePasswordPolicy(dto.passwordTemporal);
    if (policy) throw new BadRequestException(policy);
    if (dto.rolSistema === 'INSTRUCTOR' && !dto.perfil) {
      throw new BadRequestException('Para un instructor se requiere tipo y número de documento.');
    }
    const email = normalizeEmail(dto.email);
    await this.assertSinDuplicados(email, dto.perfil);
    const rol = await this.obtenerRolSistema(dto.rolSistema);

    return this.prisma.usuario.create({
      data: {
        email,
        nombreCompleto: dto.nombreCompleto.trim(),
        rolSistemaId: rol.id,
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
      throw new ForbiddenException('No puede modificar su propio rol ni el estado de su cuenta.');
    }
    const existente = await this.getOrThrow(id);
    if (
      (existente.rolSistema.codigo === 'ADMIN' || dto.rolSistema === 'ADMIN') &&
      actor.rolSistema !== 'ADMIN'
    ) {
      throw new ForbiddenException('Solo un ADMIN puede modificar o asignar el rol ADMIN.');
    }

    const rolNuevo = dto.rolSistema ? await this.obtenerRolSistema(dto.rolSistema) : undefined;
    const usuario = await this.prisma.usuario.update({
      where: { id },
      data: {
        estado: dto.estado,
        rolSistemaId: rolNuevo?.id,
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
    const objetivo = await this.getOrThrow(id);
    if (objetivo.rolSistema.codigo === 'ADMIN' && actor.rolSistema !== 'ADMIN') {
      throw new ForbiddenException('Solo un ADMIN puede restablecer la contraseña de otro ADMIN.');
    }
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
    const u = await this.prisma.usuario.findUnique({
      where: { id },
      include: { rolSistema: true },
    });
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

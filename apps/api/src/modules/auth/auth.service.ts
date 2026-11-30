import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { getDummyHash, hashPassword, validatePasswordPolicy, verifyPassword } from '../../common/security/password';
import { generateSessionToken, hashSessionToken } from '../../common/security/session-token';
import { normalizeEmail } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';

const CREDENCIALES_INVALIDAS = 'Correo o contraseña incorrectos.';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async login(email: string, password: string, meta: { ip?: string; userAgent?: string }) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: normalizeEmail(email) },
      include: { rolSistema: true },
    });

    // Se verifica siempre un hash (real o ficticio) para no revelar si el correo existe.
    const ok = await verifyPassword(password, usuario?.passwordHash ?? (await getDummyHash()));
    if (!usuario || !usuario.passwordHash || !ok) throw new UnauthorizedException(CREDENCIALES_INVALIDAS);
    if (usuario.estado !== 'ACTIVO') throw new UnauthorizedException('La cuenta está inactiva. Contacte a coordinación.');

    const ttlHours = this.config.get<number>('SESSION_TTL_HOURS') ?? 12;
    const token = generateSessionToken();
    const expiraEn = new Date(Date.now() + ttlHours * 3600 * 1000);

    await this.prisma.$transaction([
      this.prisma.sesion.create({
        data: {
          usuarioId: usuario.id,
          tokenHash: hashSessionToken(token),
          expiraEn,
          ip: meta.ip?.slice(0, 100),
          userAgent: meta.userAgent?.slice(0, 300),
        },
      }),
      this.prisma.usuario.update({ where: { id: usuario.id }, data: { ultimoAcceso: new Date() } }),
    ]);

    return {
      token,
      expiraEn: expiraEn.toISOString(),
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombreCompleto: usuario.nombreCompleto,
        rolSistema: usuario.rolSistema.codigo,
        rolSistemaNombre: usuario.rolSistema.nombre,
        debeCambiarPassword: usuario.debeCambiarPassword,
      },
    };
  }

  async logout(user: AuthUser) {
    await this.prisma.sesion.update({ where: { id: user.sessionId }, data: { revocadaEn: new Date() } });
    return { ok: true };
  }

  async me(user: AuthUser) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        nombreCompleto: true,
        rolSistema: { select: { id: true, codigo: true, nombre: true } },
        debeCambiarPassword: true,
        ultimoAcceso: true,
        perfilInstructor: { select: { tipoDocumento: true, numeroDocumento: true, telefono: true, areaFormacion: true } },
      },
    });
    return {
      id: usuario.id,
      email: usuario.email,
      nombreCompleto: usuario.nombreCompleto,
      rolSistema: usuario.rolSistema.codigo,
      rolSistemaNombre: usuario.rolSistema.nombre,
      debeCambiarPassword: usuario.debeCambiarPassword,
      ultimoAcceso: usuario.ultimoAcceso,
      perfilInstructor: usuario.perfilInstructor,
    };
  }

  async cambiarPassword(user: AuthUser, actual: string, nueva: string) {
    const usuario = await this.prisma.usuario.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(actual, usuario.passwordHash))) {
      throw new BadRequestException('La contraseña actual no es correcta.');
    }
    const policyError = validatePasswordPolicy(nueva);
    if (policyError) throw new BadRequestException(policyError);
    if (actual === nueva) throw new BadRequestException('La nueva contraseña debe ser distinta de la actual.');

    const passwordHash = await hashPassword(nueva);
    await this.prisma.$transaction([
      this.prisma.usuario.update({
        where: { id: user.id },
        data: { passwordHash, debeCambiarPassword: false },
      }),
      // Cierra las demás sesiones abiertas del usuario.
      this.prisma.sesion.updateMany({
        where: { usuarioId: user.id, id: { not: user.sessionId }, revocadaEn: null },
        data: { revocadaEn: new Date() },
      }),
    ]);
    return { ok: true };
  }
}

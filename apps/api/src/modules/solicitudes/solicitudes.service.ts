import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword, validatePasswordPolicy } from '../../common/security/password';
import { normalizeDocumento, normalizeEmail, normalizeText } from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { AcademicoService } from '../academico/academico.service';
import { UsuariosService, usuarioPublicSelect } from '../usuarios/usuarios.service';
import { AprobarSolicitudDto, CrearSolicitudRegistroDto, RechazarSolicitudDto } from './solicitudes.dto';
import type { EstadoSolicitud } from '../../generated/prisma/enums';

@Injectable()
export class SolicitudesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usuarios: UsuariosService,
    private readonly academico: AcademicoService,
  ) { }

  /**
   * Crea una solicitud pública en estado PENDIENTE.
   * No crea usuario ni otorga acceso hasta la validación de coordinación.
   */
  async crearPublica(dto: CrearSolicitudRegistroDto) {
    const email = normalizeEmail(dto.email);
    const numeroDocumento = normalizeDocumento(dto.numeroDocumento);

    const pendiente = await this.prisma.solicitudRegistro.findFirst({
      where: {
        estado: 'PENDIENTE',
        OR: [{ email }, { tipoDocumento: dto.tipoDocumento, numeroDocumento }],
      },
      select: { id: true },
    });
    if (pendiente) {
      throw new ConflictException(
        'Ya existe una solicitud pendiente con este correo o número de documento. Espere la revisión de coordinación.',
      );
    }

    const solicitud = await this.prisma.solicitudRegistro.create({
      data: {
        nombreCompleto: dto.nombreCompleto.trim(),
        email,
        tipoDocumento: dto.tipoDocumento,
        numeroDocumento,
        telefono: normalizeText(dto.telefono),
        areaFormacion: normalizeText(dto.areaFormacion),
        fichasDeclaradas: normalizeText(dto.fichasDeclaradas),
        mensaje: normalizeText(dto.mensaje),
        estado: 'PENDIENTE',
      },
      select: { id: true, estado: true, createdAt: true },
    });

    return {
      ...solicitud,
      aviso:
        'Su solicitud quedó en estado PENDIENTE. Coordinación confirmará su identidad y asignará sus fichas antes de habilitar el acceso.',
    };
  }

  listar(estado?: string) {
    const filtroEstado =
      estado === 'PENDIENTE' || estado === 'APROBADA' || estado === 'RECHAZADA'
        ? (estado as EstadoSolicitud)
        : undefined;
    return this.prisma.solicitudRegistro.findMany({
      where: filtroEstado ? { estado: filtroEstado } : undefined,
      include: {
        revisadaPor: { select: { id: true, nombreCompleto: true } },
        usuarioCreado: { select: { id: true, email: true, nombreCompleto: true } },
      },
      orderBy: [{ estado: 'asc' }, { createdAt: 'desc' }],
      take: 300,
    });
  }

  async aprobar(actor: AuthUser, id: string, dto: AprobarSolicitudDto) {
    const policy = validatePasswordPolicy(dto.passwordTemporal);
    if (policy) throw new BadRequestException(policy);

    const solicitud = await this.prisma.solicitudRegistro.findUnique({ where: { id } });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada.');
    if (solicitud.estado !== 'PENDIENTE') {
      throw new BadRequestException(`La solicitud ya fue ${solicitud.estado.toLowerCase()}.`);
    }

    const passwordHash = await hashPassword(dto.passwordTemporal);

    return this.prisma.$transaction(async (tx) => {
      await this.usuarios.assertSinDuplicados(
        solicitud.email,
        { tipoDocumento: solicitud.tipoDocumento, numeroDocumento: solicitud.numeroDocumento },
        tx,
      );

      const rolInstructor = await this.usuarios.obtenerRolSistema('INSTRUCTOR', tx);

      const usuario = await tx.usuario.create({
        data: {
          email: solicitud.email,
          nombreCompleto: solicitud.nombreCompleto,
          rolSistemaId: rolInstructor.id,
          passwordHash,
          debeCambiarPassword: true,
          creadoPorId: actor.id,
          perfilInstructor: {
            create: {
              tipoDocumento: solicitud.tipoDocumento,
              numeroDocumento: solicitud.numeroDocumento,
              telefono: solicitud.telefono,
              areaFormacion: solicitud.areaFormacion,
            },
          },
        },
        select: usuarioPublicSelect,
      });

      if (dto.asignaciones?.length) {
        for (const a of dto.asignaciones) {
          await this.academico.crearAsignacion(
            actor,
            { usuarioId: usuario.id, fichaId: a.fichaId, periodoId: a.periodoId, rol: a.rol },
            tx,
          );
        }
      }

      const actualizada = await tx.solicitudRegistro.update({
        where: { id },
        data: {
          estado: 'APROBADA',
          revisadaPorId: actor.id,
          revisadaEn: new Date(),
          observacionRevision: normalizeText(dto.observacionRevision),
          usuarioCreadoId: usuario.id,
        },
      });

      return { solicitud: actualizada, usuario };
    });
  }

  async rechazar(actor: AuthUser, id: string, dto: RechazarSolicitudDto) {
    const solicitud = await this.prisma.solicitudRegistro.findUnique({ where: { id } });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada.');
    if (solicitud.estado !== 'PENDIENTE') {
      throw new BadRequestException(`La solicitud ya fue ${solicitud.estado.toLowerCase()}.`);
    }

    return this.prisma.solicitudRegistro.update({
      where: { id },
      data: {
        estado: 'RECHAZADA',
        revisadaPorId: actor.id,
        revisadaEn: new Date(),
        observacionRevision: dto.observacionRevision.trim(),
      },
    });
  }
}

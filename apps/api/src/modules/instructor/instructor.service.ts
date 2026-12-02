import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { FichaAccessService } from '../../common/auth/ficha-access.service';
import { ROLES_FICHA, type CodigoRolFicha } from '../../common/auth/roles.constants';
import {
  normalizarNivelFormacion,
  normalizarProgramaFormacion,
  normalizeText,
} from '../../common/utils/normalize';
import type {
  ActualizarLineaBaseInstructorDto,
  LineaBaseRegistroFichaDto,
  RegistrarFichaInstructorDto,
  VincularFichaInstructorDto,
} from './instructor.dto';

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
      return { periodo: null, fichas: [], analisisTransversalResumen: null };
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
    const [juicios, lineasBase, informesVocero, informesTransversal, analisisTransversal] = fichaIds.length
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
          this.prisma.informeVocero.findMany({
            where: { periodoId: periodo.id, fichaId: { in: fichaIds } },
            include: {
              analisis: { select: { id: true, fortalezas: true, dificultades: true, acciones: true, analisisGeneral: true } },
              _count: { select: { reportesCancelacion: true, condicionamientos: true } },
              soportes: {
                where: { vigente: true },
                select: { id: true, tipoSoporte: true, estado: true, url: true },
              },
            },
          }),
          this.prisma.informeTransversal.findMany({
            where: { periodoId: periodo.id, instructorId: user.id, fichaId: { in: fichaIds } },
            include: {
              _count: { select: { aprendicesPendientes: true } },
              soportes: {
                where: { vigente: true },
                select: { id: true, tipoSoporte: true, estado: true, url: true },
              },
            },
          }),
          this.prisma.analisisTransversal.findUnique({
            where: { periodoId_instructorId: { periodoId: periodo.id, instructorId: user.id } },
            include: {
              soportes: {
                where: { tipoSoporte: 'ANALISIS_TRANSVERSAL', vigente: true },
                select: { id: true, estado: true, url: true },
                take: 1,
              },
            },
          }),
        ])
      : [[], [], [], [], null];

    const juicioPorFicha = new Map(juicios.map((j) => [j.fichaId, j]));
    const informeVoceroPorFicha = new Map(informesVocero.map((iv) => [iv.fichaId, iv]));
    const informeTransvPorFicha = new Map(informesTransversal.map((it) => [it.fichaId, it]));
    const lineaBasePorFicha = new Map<string, (typeof lineasBase)[number]>();
    for (const lb of lineasBase) {
      if (!lineaBasePorFicha.has(lb.fichaId)) lineaBasePorFicha.set(lb.fichaId, lb);
    }

    const tieneRolTransversalEnPeriodo = Array.from(porFicha.values()).some(({ roles }) =>
      roles.some((r) => r === 'TRANSVERSAL' || r === 'COMPLEMENTARIO' || r === 'ETAPA_PRODUCTIVA'),
    );

    const fichas = Array.from(porFicha.values()).map(({ ficha, roles }) => {
      const juicio = juicioPorFicha.get(ficha.id) ?? null;
      const soporte = juicio?.soportes[0] ?? null;
      const lb = lineaBasePorFicha.get(ficha.id) ?? null;
      const iv = informeVoceroPorFicha.get(ficha.id) ?? null;
      const it = informeTransvPorFicha.get(ficha.id) ?? null;
      const tieneAnalisis = Boolean(
        iv?.analisis &&
          (iv.analisis.fortalezas ||
            iv.analisis.dificultades ||
            iv.analisis.acciones ||
            iv.analisis.analisisGeneral),
      );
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
        informeVoceroResumen: iv
          ? {
              estado: iv.estado,
              totalCancelaciones: iv._count.reportesCancelacion,
              totalCondicionamientos: iv._count.condicionamientos,
              tieneAnalisis,
              totalSoportesVigentes: iv.soportes.length,
              updatedAt: iv.updatedAt,
            }
          : null,
        informeTransversalResumen: it
          ? {
              estado: it.estado,
              totalAprendicesPendientes: it._count.aprendicesPendientes,
              cantidadInscritos: it.cantidadInscritos,
              cantidadCertificados: it.cantidadCertificados,
              cantidadCancelados: it.cantidadCancelados,
              totalSoportesVigentes: it.soportes.length,
              updatedAt: it.updatedAt,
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
      analisisTransversalResumen: tieneRolTransversalEnPeriodo
        ? {
            estado: analisisTransversal ? analisisTransversal.estado : ('SIN_DILIGENCIAR' as const),
            tieneSoporte: Boolean(analisisTransversal?.soportes[0]),
            estadoSoporte: analisisTransversal?.soportes[0]?.estado ?? null,
            updatedAt: analisisTransversal?.updatedAt ?? null,
          }
        : null,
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

    const lb = await this.prisma.$transaction(async (tx) => {
      const saved = existente
        ? await tx.lineaBaseFicha.update({
            where: { id: existente.id },
            data: dataUpdate,
          })
        : await tx.lineaBaseFicha.create({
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

      await tx.historialEstadisticaFicha.create({
        data: {
          fichaId,
          periodoId,
          lineaBaseId: saved.id,
          origen: 'ACTUALIZACION_INSTRUCTOR',
          fechaCorte: saved.fechaCorte,
          matriculados: saved.matriculados,
          retirados: saved.retirados,
          cancelados: saved.cancelados,
          enFormacion: saved.enFormacion,
          enProcesoCancelacion: saved.enProcesoCancelacion,
          participando: saved.participando,
          observacion: saved.observacionRevision,
          registradoPorId: user.id,
        },
      });

      return saved;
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

  /**
   * Registro manual de una ficha por el propio instructor.
   * - Si el número de ficha no existe, se crea (con programa/nivel normalizados).
   * - Si ya existe, NO se duplica ni se sobrescriben sus datos: solo se vincula
   *   al instructor con el rol elegido.
   * - La asignación queda activa de inmediato (asignadaPorId = el mismo instructor,
   *   lo que permite a Coordinación identificar los autorregistros).
   * - Las estadísticas de línea base solo se crean si la ficha aún no tiene una.
   */
  async registrarFicha(user: AuthUser, dto: RegistrarFichaInstructorDto) {
    const numero = dto.numero.trim();

    const resultado = await this.prisma.$transaction(async (tx) => {
      const [periodo, rol] = await Promise.all([
        tx.periodoReporte.findUnique({ where: { id: dto.periodoId } }),
        tx.rol.findFirst({ where: { codigo: dto.rol, ambito: 'FICHA', activo: true } }),
      ]);
      if (!periodo) throw new NotFoundException('Periodo de reporte no encontrado.');
      if (periodo.estado !== 'ABIERTO') {
        throw new BadRequestException('El periodo de reporte está cerrado; no se pueden registrar fichas.');
      }
      if (!rol) throw new BadRequestException(`Rol de ficha inválido o inactivo: ${dto.rol}`);

      let ficha = await tx.ficha.findUnique({ where: { numero } });
      const fichaExistente = Boolean(ficha);

      if (ficha) {
        if (ficha.estado !== 'ACTIVA') {
          throw new ConflictException(
            `La ficha ${numero} existe pero está inactiva. Solicita a Coordinación que la reactive.`,
          );
        }
      } else {
        try {
          ficha = await tx.ficha.create({
            data: {
              numero,
              programaFormacion: normalizarProgramaFormacion(dto.programaFormacion),
              nivelFormacion: normalizarNivelFormacion(dto.nivelFormacion),
              jornada: normalizeText(dto.jornada),
              sede: normalizeText(dto.sede),
            },
          });
        } catch (e) {
          if (isUniqueViolation(e)) {
            throw new ConflictException('Otra persona registró esta ficha al mismo tiempo. Intenta de nuevo.');
          }
          throw e;
        }
      }

      const asignacionPrevia = await tx.asignacionFicha.findUnique({
        where: {
          usuarioId_fichaId_periodoId_rolId: {
            usuarioId: user.id,
            fichaId: ficha.id,
            periodoId: periodo.id,
            rolId: rol.id,
          },
        },
      });
      if (asignacionPrevia?.activa) {
        throw new ConflictException(
          `Ya tienes asignada la ficha ${numero} con el rol ${rol.nombre} en el periodo ${periodo.codigo}.`,
        );
      }

      if (dto.rol === 'VOCERO') {
        const otroVocero = await tx.asignacionFicha.findFirst({
          where: {
            fichaId: ficha.id,
            periodoId: periodo.id,
            rol: { codigo: 'VOCERO' },
            activa: true,
            usuarioId: { not: user.id },
          },
          include: { usuario: { select: { nombreCompleto: true } } },
        });
        if (otroVocero) {
          throw new ConflictException(
            `La ficha ${numero} ya tiene vocero activo en el periodo (${otroVocero.usuario.nombreCompleto}). Comunícate con Coordinación.`,
          );
        }
      }

      const asignacion = asignacionPrevia
        ? await tx.asignacionFicha.update({
            where: { id: asignacionPrevia.id },
            data: { activa: true, asignadaPorId: user.id },
          })
        : await tx.asignacionFicha.create({
            data: {
              usuarioId: user.id,
              fichaId: ficha.id,
              periodoId: periodo.id,
              rolId: rol.id,
              asignadaPorId: user.id,
            },
          });

      // Línea base: solo si se enviaron datos y la ficha no tiene una registrada.
      let lineaBaseCreada = false;
      let lineaBaseOmitida = false;
      const lbDto = dto.lineaBase;
      if (lbDto && tieneDatosLineaBase(lbDto)) {
        const lbExistente = await tx.lineaBaseFicha.findFirst({ where: { fichaId: ficha.id } });
        if (lbExistente) {
          lineaBaseOmitida = true;
        } else {
          const nuevaLb = await tx.lineaBaseFicha.create({
            data: {
              fichaId: ficha.id,
              fuente: 'REGISTRO_INSTRUCTOR',
              filaExcel: 0,
              programaEnFuente: ficha.programaFormacion,
              nivelEnFuente: ficha.nivelFormacion,
              voceroCoincidencia: 'MANUAL',
              etapaPracticaCoincidencia: 'MANUAL',
              matriculados: lbDto.matriculados ?? null,
              retirados: lbDto.retirados ?? null,
              cancelados: lbDto.cancelados ?? null,
              enFormacion: lbDto.enFormacion ?? null,
              enProcesoCancelacion: lbDto.enProcesoCancelacion ?? null,
              participando: lbDto.participando ?? null,
              fechaCorte: toDate(lbDto.fechaCorte),
              inicioLectiva: toDate(lbDto.inicioLectiva),
              finLectiva: toDate(lbDto.finLectiva),
              finProductiva: toDate(lbDto.finProductiva),
              finFicha: toDate(lbDto.finFicha),
              observacionRevision: normalizeText(lbDto.observacionRevision),
              alertas: [],
              requiereRevision: false,
              estadoRevision: 'REVISADO',
              importadoPorId: user.id,
              revisadoPorId: user.id,
              revisadoEn: new Date(),
            },
          });
          await tx.historialEstadisticaFicha.create({
            data: {
              fichaId: ficha.id,
              periodoId: periodo.id,
              lineaBaseId: nuevaLb.id,
              origen: 'REGISTRO_INSTRUCTOR',
              fechaCorte: nuevaLb.fechaCorte,
              matriculados: nuevaLb.matriculados,
              retirados: nuevaLb.retirados,
              cancelados: nuevaLb.cancelados,
              enFormacion: nuevaLb.enFormacion,
              enProcesoCancelacion: nuevaLb.enProcesoCancelacion,
              participando: nuevaLb.participando,
              observacion: nuevaLb.observacionRevision,
              registradoPorId: user.id,
            },
          });
          lineaBaseCreada = true;
        }
      }

      return { ficha, periodo, rol, asignacion, fichaExistente, lineaBaseCreada, lineaBaseOmitida };
    });

    const avisos: string[] = [];
    if (resultado.fichaExistente) {
      avisos.push(
        `La ficha ${numero} ya existía en el sistema; se conservaron sus datos (${resultado.ficha.programaFormacion}) y se te vinculó con el rol elegido.`,
      );
    }
    if (resultado.lineaBaseOmitida) {
      avisos.push(
        'La ficha ya tenía estadísticas de línea base; no se sobrescribieron. Puedes ajustarlas con «Editar estadísticas».',
      );
    }

    return {
      fichaCreada: !resultado.fichaExistente,
      lineaBaseCreada: resultado.lineaBaseCreada,
      avisos,
      ficha: {
        id: resultado.ficha.id,
        numero: resultado.ficha.numero,
        programaFormacion: resultado.ficha.programaFormacion,
        nivelFormacion: resultado.ficha.nivelFormacion,
        jornada: resultado.ficha.jornada,
        sede: resultado.ficha.sede,
      },
      asignacion: {
        id: resultado.asignacion.id,
        periodoId: resultado.periodo.id,
        periodoCodigo: resultado.periodo.codigo,
        rol: resultado.rol.codigo as CodigoRolFicha,
      },
    };
  }

  /**
   * Lista todas las fichas activas del sistema con su última línea base,
   * para que instructores (especialmente Transversal / Complementario / Etapa Productiva)
   * puedan seleccionarlas de un desplegable sin digitar datos manualmente.
   */
  async listarFichasDisponibles() {
    const [fichas, lineasBase] = await Promise.all([
      this.prisma.ficha.findMany({
        where: { estado: 'ACTIVA' },
        orderBy: { numero: 'asc' },
      }),
      this.prisma.lineaBaseFicha.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const lbPorFicha = new Map<string, (typeof lineasBase)[number]>();
    for (const lb of lineasBase) {
      if (!lbPorFicha.has(lb.fichaId)) lbPorFicha.set(lb.fichaId, lb);
    }

    return fichas.map((f) => {
      const lb = lbPorFicha.get(f.id) ?? null;
      return {
        id: f.id,
        numero: f.numero,
        programaFormacion: f.programaFormacion,
        nivelFormacion: f.nivelFormacion,
        jornada: f.jornada,
        sede: f.sede,
        lineaBase: lb
          ? {
              matriculados: lb.matriculados,
              retirados: lb.retirados,
              cancelados: lb.cancelados,
              enFormacion: lb.enFormacion,
              enProcesoCancelacion: lb.enProcesoCancelacion,
              participando: lb.participando,
              inicioLectiva: lb.inicioLectiva ? lb.inicioLectiva.toISOString().slice(0, 10) : null,
              finLectiva: lb.finLectiva ? lb.finLectiva.toISOString().slice(0, 10) : null,
              finFicha: lb.finFicha ? lb.finFicha.toISOString().slice(0, 10) : null,
              estadoRevision: lb.estadoRevision,
            }
          : null,
      };
    });
  }

  /**
   * Vincula una ficha existente al instructor autenticado con el rol elegido
   * en el periodo abierto seleccionado (sin duplicar ni modificar datos de la ficha).
   */
  async vincularFichaExistente(user: AuthUser, dto: VincularFichaInstructorDto) {
    const resultado = await this.prisma.$transaction(async (tx) => {
      const [periodo, ficha, rol] = await Promise.all([
        tx.periodoReporte.findUnique({ where: { id: dto.periodoId } }),
        tx.ficha.findUnique({ where: { id: dto.fichaId } }),
        tx.rol.findFirst({ where: { codigo: dto.rol, ambito: 'FICHA', activo: true } }),
      ]);
      if (!periodo) throw new NotFoundException('Periodo de reporte no encontrado.');
      if (periodo.estado !== 'ABIERTO') {
        throw new BadRequestException('El periodo de reporte está cerrado; no se pueden vincular fichas.');
      }
      if (!ficha) throw new NotFoundException('Ficha no encontrada.');
      if (ficha.estado !== 'ACTIVA') {
        throw new ConflictException(`La ficha ${ficha.numero} está inactiva. Solicita a Coordinación que la reactive.`);
      }
      if (!rol) throw new BadRequestException(`Rol de ficha inválido o inactivo: ${dto.rol}`);

      const asignacionPrevia = await tx.asignacionFicha.findUnique({
        where: {
          usuarioId_fichaId_periodoId_rolId: {
            usuarioId: user.id,
            fichaId: ficha.id,
            periodoId: periodo.id,
            rolId: rol.id,
          },
        },
      });
      if (asignacionPrevia?.activa) {
        throw new ConflictException(
          `Ya tienes vinculada la ficha ${ficha.numero} con el rol ${rol.nombre} en el periodo ${periodo.codigo}.`,
        );
      }

      if (dto.rol === 'VOCERO') {
        const otroVocero = await tx.asignacionFicha.findFirst({
          where: {
            fichaId: ficha.id,
            periodoId: periodo.id,
            rol: { codigo: 'VOCERO' },
            activa: true,
            usuarioId: { not: user.id },
          },
          include: { usuario: { select: { nombreCompleto: true } } },
        });
        if (otroVocero) {
          throw new ConflictException(
            `La ficha ${ficha.numero} ya tiene vocero activo en el periodo (${otroVocero.usuario.nombreCompleto}).`,
          );
        }
      }

      const asignacion = asignacionPrevia
        ? await tx.asignacionFicha.update({
            where: { id: asignacionPrevia.id },
            data: { activa: true, asignadaPorId: user.id },
          })
        : await tx.asignacionFicha.create({
            data: {
              usuarioId: user.id,
              fichaId: ficha.id,
              periodoId: periodo.id,
              rolId: rol.id,
              asignadaPorId: user.id,
            },
          });

      return { ficha, periodo, rol, asignacion };
    });

    return {
      fichaCreada: false,
      lineaBaseCreada: false,
      avisos: [],
      ficha: {
        id: resultado.ficha.id,
        numero: resultado.ficha.numero,
        programaFormacion: resultado.ficha.programaFormacion,
        nivelFormacion: resultado.ficha.nivelFormacion,
        jornada: resultado.ficha.jornada,
        sede: resultado.ficha.sede,
      },
      asignacion: {
        id: resultado.asignacion.id,
        periodoId: resultado.periodo.id,
        periodoCodigo: resultado.periodo.codigo,
        rol: resultado.rol.codigo as CodigoRolFicha,
      },
    };
  }
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';
}

function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}

function tieneDatosLineaBase(lb: LineaBaseRegistroFichaDto): boolean {
  const valores = [
    lb.matriculados,
    lb.retirados,
    lb.cancelados,
    lb.enFormacion,
    lb.enProcesoCancelacion,
    lb.participando,
    lb.fechaCorte,
    lb.inicioLectiva,
    lb.finLectiva,
    lb.finProductiva,
    lb.finFicha,
    normalizeText(lb.observacionRevision),
  ];
  return valores.some((v) => v !== null && v !== undefined && v !== '');
}

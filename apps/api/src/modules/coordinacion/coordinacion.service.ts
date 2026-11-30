import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CoordinacionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Dashboard de coordinación para un periodo.
   * Distingue explícitamente "SIN_DILIGENCIAR" (ausencia de registro o conteo NULL)
   * de valores numéricos cero (0). Nunca genera cifras ficticias.
   */
  async dashboard(periodoId?: string) {
    const periodo = periodoId
      ? await this.prisma.periodoReporte.findUnique({ where: { id: periodoId } })
      : (await this.prisma.periodoReporte.findFirst({
          where: { estado: 'ABIERTO' },
          orderBy: { fechaInicio: 'desc' },
        })) ??
        (await this.prisma.periodoReporte.findFirst({ orderBy: { fechaInicio: 'desc' } }));

    const solicitudesPendientes = await this.prisma.solicitudRegistro.count({
      where: { estado: 'PENDIENTE' },
    });

    if (!periodo) {
      return {
        periodo: null,
        solicitudesPendientes,
        metricas: null,
        metricasLineaBase: null,
        metricasVocero: null,
        metricasTransversal: null,
        fichas: [],
        informesTransversal: [],
        analisisTransversal: [],
      };
    }

    const [
      fichasDb,
      asignaciones,
      juicios,
      lineasBase,
      informesVocero,
      informesTransversalDb,
      analisisTransversalDb,
    ] = await Promise.all([
      this.prisma.ficha.findMany({
        where: { estado: 'ACTIVA' },
        orderBy: { numero: 'asc' },
      }),
      this.prisma.asignacionFicha.findMany({
        where: { periodoId: periodo.id, activa: true },
        include: {
          usuario: {
            select: {
              id: true,
              nombreCompleto: true,
              email: true,
              perfilInstructor: { select: { rolFuente: true } },
            },
          },
          rol: { select: { codigo: true, nombre: true } },
        },
      }),
      this.prisma.juicioEvaluativo.findMany({
        where: { periodoId: periodo.id },
        include: {
          actualizadoPor: { select: { id: true, nombreCompleto: true } },
          soportes: {
            where: { tipoSoporte: 'REPORTE_JUICIOS_SOFIA', vigente: true },
            include: {
              registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
              revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
            },
            take: 1,
          },
        },
      }),
      this.prisma.lineaBaseFicha.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.informeVocero.findMany({
        where: { periodoId: periodo.id },
        include: {
          actualizadoPor: { select: { id: true, nombreCompleto: true } },
          analisis: {
            select: { id: true, fortalezas: true, dificultades: true, acciones: true, analisisGeneral: true },
          },
          _count: { select: { reportesCancelacion: true, condicionamientos: true } },
          soportes: {
            where: { vigente: true },
            include: {
              registradoPor: { select: { id: true, nombreCompleto: true, email: true } },
              revisadoPor: { select: { id: true, nombreCompleto: true, email: true } },
            },
          },
        },
      }),
      this.prisma.informeTransversal.findMany({
        where: { periodoId: periodo.id },
        include: {
          _count: { select: { aprendicesPendientes: true } },
          soportes: {
            where: { vigente: true },
            select: { id: true, estado: true, tipoSoporte: true, url: true },
          },
        },
      }),
      this.prisma.analisisTransversal.findMany({
        where: { periodoId: periodo.id },
        include: {
          soportes: {
            where: { tipoSoporte: 'ANALISIS_TRANSVERSAL', vigente: true },
            select: { id: true, estado: true, url: true },
            take: 1,
          },
        },
      }),
    ]);

    const juicioPorFicha = new Map(juicios.map((j) => [j.fichaId, j]));
    const informeVoceroPorFicha = new Map(informesVocero.map((iv) => [iv.fichaId, iv]));
    const lineaBasePorFicha = new Map<string, (typeof lineasBase)[number]>();
    for (const lb of lineasBase) {
      if (!lineaBasePorFicha.has(lb.fichaId)) lineaBasePorFicha.set(lb.fichaId, lb);
    }
    const asigPorFicha = new Map<string, typeof asignaciones>();
    for (const a of asignaciones) {
      const list = asigPorFicha.get(a.fichaId) ?? [];
      list.push(a);
      asigPorFicha.set(a.fichaId, list);
    }

    let fichasSinDiligenciar = 0;
    let fichasBorrador = 0;
    let fichasEnviadas = 0;
    let soportesPendientes = 0;
    let soportesVerificados = 0;
    let soportesDevueltos = 0;
    let soportesSinRegistrar = 0;

    let fichasConEvaluados = 0;
    let sumaEvaluados = 0;
    let fichasConCompletos = 0;
    let sumaCompletos = 0;
    let fichasConPendientes = 0;
    let sumaPendientes = 0;

    // Métricas agregadas de línea base (separadas de SOFIA Plus)
    let lbConDatos = 0;
    let lbRevisadas = 0;
    let lbPendientes = 0;
    let lbSinDatos = 0;
    let lbConMat = 0;
    let lbSumaMat = 0;
    let lbConForm = 0;
    let lbSumaForm = 0;
    let lbConPart = 0;
    let lbSumaPart = 0;
    let lbConRet = 0;
    let lbSumaRet = 0;
    let lbConCanc = 0;
    let lbSumaCanc = 0;
    let lbConProc = 0;
    let lbSumaProc = 0;

    // Métricas agregadas de Informe del Vocero
    let vocSinDiligenciar = 0;
    let vocBorrador = 0;
    let vocEnviados = 0;
    let vocTotalCancelaciones = 0;
    let vocTotalCondicionamientos = 0;
    let vocConAnalisis = 0;
    let vocSoportesVerificados = 0;
    let vocSoportesPendientes = 0;
    let vocSoportesDevueltos = 0;

    const fichas = fichasDb.map((ficha) => {
      const asigs = asigPorFicha.get(ficha.id) ?? [];
      const mapUsuario = (u: (typeof asignaciones)[number]['usuario']) => ({
        id: u.id,
        nombreCompleto: u.nombreCompleto,
        email: u.email,
        rolFuente: u.perfilInstructor?.rolFuente ?? null,
      });
      const voceroRaw = asigs.find((a) => a.rol.codigo === 'VOCERO')?.usuario ?? null;
      const vocero = voceroRaw ? mapUsuario(voceroRaw) : null;
      const transversales = asigs.filter((a) => a.rol.codigo === 'TRANSVERSAL').map((a) => mapUsuario(a.usuario));
      const complementarios = asigs.filter((a) => a.rol.codigo === 'COMPLEMENTARIO').map((a) => mapUsuario(a.usuario));
      const etapaProductiva = asigs.filter((a) => a.rol.codigo === 'ETAPA_PRODUCTIVA').map((a) => mapUsuario(a.usuario));
      const juicio = juicioPorFicha.get(ficha.id) ?? null;
      const soporte = juicio?.soportes[0] ?? null;
      const lb = lineaBasePorFicha.get(ficha.id) ?? null;
      const iv = informeVoceroPorFicha.get(ficha.id) ?? null;
      const estadoVocero = iv ? iv.estado : ('SIN_DILIGENCIAR' as const);
      if (estadoVocero === 'SIN_DILIGENCIAR') vocSinDiligenciar++;
      else if (estadoVocero === 'BORRADOR') vocBorrador++;
      else vocEnviados++;

      const tieneAnalisisVocero = Boolean(
        iv?.analisis &&
          (iv.analisis.fortalezas ||
            iv.analisis.dificultades ||
            iv.analisis.acciones ||
            iv.analisis.analisisGeneral),
      );
      if (iv) {
        vocTotalCancelaciones += iv._count.reportesCancelacion;
        vocTotalCondicionamientos += iv._count.condicionamientos;
        if (tieneAnalisisVocero) vocConAnalisis++;
        for (const s of iv.soportes) {
          if (s.estado === 'VERIFICADO') vocSoportesVerificados++;
          else if (s.estado === 'DEVUELTO') vocSoportesDevueltos++;
          else vocSoportesPendientes++;
        }
      }

      const estadoDiligenciamiento = juicio ? juicio.estado : ('SIN_DILIGENCIAR' as const);
      if (estadoDiligenciamiento === 'SIN_DILIGENCIAR') fichasSinDiligenciar++;
      else if (estadoDiligenciamiento === 'BORRADOR') fichasBorrador++;
      else fichasEnviadas++;

      if (!soporte) soportesSinRegistrar++;
      else if (soporte.estado === 'PENDIENTE') soportesPendientes++;
      else if (soporte.estado === 'VERIFICADO') soportesVerificados++;
      else soportesDevueltos++;

      if (juicio?.cantidadEvaluados !== null && juicio?.cantidadEvaluados !== undefined) {
        fichasConEvaluados++;
        sumaEvaluados += juicio.cantidadEvaluados;
      }
      if (juicio?.cantidadJuiciosCompletos !== null && juicio?.cantidadJuiciosCompletos !== undefined) {
        fichasConCompletos++;
        sumaCompletos += juicio.cantidadJuiciosCompletos;
      }
      if (juicio?.cantidadJuiciosPendientes !== null && juicio?.cantidadJuiciosPendientes !== undefined) {
        fichasConPendientes++;
        sumaPendientes += juicio.cantidadJuiciosPendientes;
      }

      if (!lb) {
        lbSinDatos++;
      } else {
        lbConDatos++;
        if (lb.estadoRevision === 'REVISADO') lbRevisadas++;
        else if (lb.estadoRevision === 'PENDIENTE_REVISION') lbPendientes++;
        if (lb.matriculados !== null && lb.matriculados !== undefined) {
          lbConMat++;
          lbSumaMat += lb.matriculados;
        }
        if (lb.enFormacion !== null && lb.enFormacion !== undefined) {
          lbConForm++;
          lbSumaForm += lb.enFormacion;
        }
        if (lb.participando !== null && lb.participando !== undefined) {
          lbConPart++;
          lbSumaPart += lb.participando;
        }
        if (lb.retirados !== null && lb.retirados !== undefined) {
          lbConRet++;
          lbSumaRet += lb.retirados;
        }
        if (lb.cancelados !== null && lb.cancelados !== undefined) {
          lbConCanc++;
          lbSumaCanc += lb.cancelados;
        }
        if (lb.enProcesoCancelacion !== null && lb.enProcesoCancelacion !== undefined) {
          lbConProc++;
          lbSumaProc += lb.enProcesoCancelacion;
        }
      }

      return {
        ficha: {
          id: ficha.id,
          numero: ficha.numero,
          programaFormacion: ficha.programaFormacion,
          nivelFormacion: ficha.nivelFormacion,
          jornada: ficha.jornada,
          sede: ficha.sede,
        },
        vocero,
        transversales,
        complementarios,
        etapaProductiva,
        estadoDiligenciamiento,
        ultimaActualizacion: juicio?.updatedAt ?? null,
        actualizadoPor: juicio?.actualizadoPor ?? null,
        juicio: juicio
          ? {
              id: juicio.id,
              fechaCorte: juicio.fechaCorte ? juicio.fechaCorte.toISOString().slice(0, 10) : null,
              cantidadEvaluados: juicio.cantidadEvaluados,
              cantidadJuiciosCompletos: juicio.cantidadJuiciosCompletos,
              cantidadJuiciosPendientes: juicio.cantidadJuiciosPendientes,
              observaciones: juicio.observaciones,
              enviadoEn: juicio.enviadoEn,
            }
          : null,
        soporteVigente: soporte
          ? {
              id: soporte.id,
              url: soporte.url,
              tipoSoporte: soporte.tipoSoporte,
              descripcion: soporte.descripcion,
              estado: soporte.estado,
              observacionRevision: soporte.observacionRevision,
              registradoPor: soporte.registradoPor,
              revisadoPor: soporte.revisadoPor,
              revisadoEn: soporte.revisadoEn,
              createdAt: soporte.createdAt,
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
              updatedAt: lb.updatedAt,
            }
          : null,
        informeVocero: iv
          ? {
              id: iv.id,
              estado: iv.estado,
              cantidadAprendices: iv.cantidadAprendices,
              cantidadActivos: iv.cantidadActivos,
              totalCancelaciones: iv._count.reportesCancelacion,
              totalCondicionamientos: iv._count.condicionamientos,
              tieneAnalisis: tieneAnalisisVocero,
              enviadoEn: iv.enviadoEn,
              updatedAt: iv.updatedAt,
              actualizadoPor: iv.actualizadoPor,
              soportesVigentes: iv.soportes.map((s) => ({
                id: s.id,
                url: s.url,
                tipoSoporte: s.tipoSoporte,
                descripcion: s.descripcion,
                estado: s.estado,
                observacionRevision: s.observacionRevision,
                registradoPor: s.registradoPor,
                revisadoPor: s.revisadoPor,
                revisadoEn: s.revisadoEn,
                createdAt: s.createdAt,
              })),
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
      solicitudesPendientes,
      metricas: {
        totalFichas: fichasDb.length,
        fichasDiligenciadas: fichasBorrador + fichasEnviadas,
        fichasSinDiligenciar,
        fichasBorrador,
        fichasEnviadas,
        soportesSinRegistrar,
        soportesPendientes,
        soportesVerificados,
        soportesDevueltos,
        // Sumas agregadas: null cuando ninguna ficha ha diligenciado ese campo
        // para no confundir "sin datos" con 0 real.
        totalEvaluados: fichasConEvaluados > 0 ? sumaEvaluados : null,
        fichasConEvaluados,
        totalJuiciosCompletos: fichasConCompletos > 0 ? sumaCompletos : null,
        fichasConCompletos,
        totalJuiciosPendientes: fichasConPendientes > 0 ? sumaPendientes : null,
        fichasConPendientes,
      },
      metricasLineaBase: {
        totalFichas: fichasDb.length,
        conLineaBase: lbConDatos,
        sinLineaBase: lbSinDatos,
        revisadas: lbRevisadas,
        pendientesRevision: lbPendientes,
        totalMatriculados: lbConMat > 0 ? lbSumaMat : null,
        fichasConMatriculados: lbConMat,
        totalEnFormacion: lbConForm > 0 ? lbSumaForm : null,
        fichasConEnFormacion: lbConForm,
        totalParticipando: lbConPart > 0 ? lbSumaPart : null,
        fichasConParticipando: lbConPart,
        totalRetirados: lbConRet > 0 ? lbSumaRet : null,
        fichasConRetirados: lbConRet,
        totalCancelados: lbConCanc > 0 ? lbSumaCanc : null,
        fichasConCancelados: lbConCanc,
        totalEnProcesoCancelacion: lbConProc > 0 ? lbSumaProc : null,
        fichasConEnProcesoCancelacion: lbConProc,
      },
      metricasVocero: {
        totalFichas: fichasDb.length,
        diligenciados: vocBorrador + vocEnviados,
        sinDiligenciar: vocSinDiligenciar,
        borrador: vocBorrador,
        enviados: vocEnviados,
        totalCancelaciones: vocTotalCancelaciones,
        totalCondicionamientos: vocTotalCondicionamientos,
        conAnalisis: vocConAnalisis,
        soportesVerificados: vocSoportesVerificados,
        soportesPendientes: vocSoportesPendientes,
        soportesDevueltos: vocSoportesDevueltos,
      },
      ...this.construirResumenTransversal(
        fichasDb,
        asignaciones,
        informesTransversalDb,
        analisisTransversalDb,
      ),
      fichas,
    };
  }

  private construirResumenTransversal(
    fichasDb: { id: string; numero: string; programaFormacion: string }[],
    asignaciones: {
      fichaId: string;
      usuarioId: string;
      usuario: { id: string; nombreCompleto: string; email: string };
      rol: { codigo: string; nombre: string };
    }[],
    informesDb: {
      id: string;
      fichaId: string;
      instructorId: string;
      estado: 'BORRADOR' | 'ENVIADO';
      cantidadAprendices: number | null;
      competencias: string | null;
      updatedAt: Date;
      _count: { aprendicesPendientes: number };
      soportes: { id: string; estado: string; tipoSoporte: string; url: string }[];
    }[],
    analisisDb: {
      id: string;
      instructorId: string;
      estado: 'BORRADOR' | 'ENVIADO';
      updatedAt: Date;
      soportes: { id: string; estado: string; url: string }[];
    }[],
  ) {
    const ROLES_T = new Set(['TRANSVERSAL', 'COMPLEMENTARIO', 'ETAPA_PRODUCTIVA']);
    const fichaById = new Map(fichasDb.map((f) => [f.id, f]));
    const infMap = new Map(informesDb.map((i) => [`${i.fichaId}:${i.instructorId}`, i]));
    const anaMap = new Map(analisisDb.map((a) => [a.instructorId, a]));

    const paresMap = new Map<
      string,
      {
        ficha: { id: string; numero: string; programaFormacion: string };
        instructor: { id: string; nombreCompleto: string; email: string };
        roles: string[];
      }
    >();
    const instructoresMap = new Map<
      string,
      { instructor: { id: string; nombreCompleto: string; email: string }; roles: Set<string>; totalFichas: number }
    >();

    for (const a of asignaciones) {
      if (!ROLES_T.has(a.rol.codigo)) continue;
      const ficha = fichaById.get(a.fichaId);
      if (!ficha) continue;

      const key = `${a.fichaId}:${a.usuarioId}`;
      const existing = paresMap.get(key);
      if (existing) {
        if (!existing.roles.includes(a.rol.codigo)) existing.roles.push(a.rol.codigo);
      } else {
        paresMap.set(key, { ficha, instructor: a.usuario, roles: [a.rol.codigo] });
      }

      const instEntry = instructoresMap.get(a.usuarioId);
      if (instEntry) {
        instEntry.roles.add(a.rol.codigo);
      } else {
        instructoresMap.set(a.usuarioId, {
          instructor: a.usuario,
          roles: new Set([a.rol.codigo]),
          totalFichas: 0,
        });
      }
    }

    for (const par of paresMap.values()) {
      const inst = instructoresMap.get(par.instructor.id);
      if (inst) inst.totalFichas++;
    }

    let enviados = 0;
    let borrador = 0;
    let sinDiligenciar = 0;
    let totalAprendicesPendientes = 0;
    let soportesVerificados = 0;
    let soportesPendientes = 0;
    let soportesDevueltos = 0;

    const informesTransversal = Array.from(paresMap.values())
      .sort((a, b) => a.ficha.numero.localeCompare(b.ficha.numero) || a.instructor.nombreCompleto.localeCompare(b.instructor.nombreCompleto))
      .map((par) => {
        const inf = infMap.get(`${par.ficha.id}:${par.instructor.id}`) ?? null;
        const estado = inf ? inf.estado : ('SIN_DILIGENCIAR' as const);
        if (estado === 'ENVIADO') enviados++;
        else if (estado === 'BORRADOR') borrador++;
        else sinDiligenciar++;

        if (inf) {
          totalAprendicesPendientes += inf._count.aprendicesPendientes;
          for (const s of inf.soportes) {
            if (s.estado === 'VERIFICADO') soportesVerificados++;
            else if (s.estado === 'DEVUELTO') soportesDevueltos++;
            else soportesPendientes++;
          }
        }

        return {
          ficha: par.ficha,
          instructor: par.instructor,
          roles: par.roles,
          estado,
          cantidadAprendices: inf?.cantidadAprendices ?? null,
          totalAprendicesPendientes: inf?._count.aprendicesPendientes ?? 0,
          soportesVigentes: inf?.soportes ?? [],
          updatedAt: inf?.updatedAt ?? null,
        };
      });

    let analisisEnviados = 0;
    let analisisBorrador = 0;
    let analisisSinDiligenciar = 0;

    const analisisTransversal = Array.from(instructoresMap.values())
      .sort((a, b) => a.instructor.nombreCompleto.localeCompare(b.instructor.nombreCompleto))
      .map((entry) => {
        const ana = anaMap.get(entry.instructor.id) ?? null;
        const estado = ana ? ana.estado : ('SIN_DILIGENCIAR' as const);
        if (estado === 'ENVIADO') analisisEnviados++;
        else if (estado === 'BORRADOR') analisisBorrador++;
        else analisisSinDiligenciar++;

        const sop = ana?.soportes[0] ?? null;
        if (sop) {
          if (sop.estado === 'VERIFICADO') soportesVerificados++;
          else if (sop.estado === 'DEVUELTO') soportesDevueltos++;
          else soportesPendientes++;
        }

        return {
          instructor: entry.instructor,
          roles: Array.from(entry.roles),
          totalFichas: entry.totalFichas,
          estado,
          soporteVigente: sop,
          updatedAt: ana?.updatedAt ?? null,
        };
      });

    return {
      metricasTransversal: {
        totalAsignaciones: informesTransversal.length,
        diligenciados: enviados + borrador,
        enviados,
        borrador,
        sinDiligenciar,
        totalAprendicesPendientes,
        totalInstructores: analisisTransversal.length,
        analisisEnviados,
        analisisBorrador,
        analisisSinDiligenciar,
        soportesVerificados,
        soportesPendientes,
        soportesDevueltos,
      },
      informesTransversal,
      analisisTransversal,
    };
  }

  /**
   * Historial cronológico de estadísticas de una ficha (append-only)
   * para reportes y gráficas de evolución por fecha.
   */
  async historialEstadisticasFicha(fichaId: string) {
    const ficha = await this.prisma.ficha.findUnique({
      where: { id: fichaId },
      select: { id: true, numero: true, programaFormacion: true, nivelFormacion: true },
    });
    if (!ficha) throw new NotFoundException('Ficha no encontrada.');

    const puntos = await this.prisma.historialEstadisticaFicha.findMany({
      where: { fichaId },
      include: {
        periodo: { select: { id: true, codigo: true, nombre: true } },
        registradoPor: { select: { id: true, nombreCompleto: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      ficha,
      puntos: puntos.map((p) => ({
        id: p.id,
        origen: p.origen,
        fechaCorte: p.fechaCorte ? p.fechaCorte.toISOString().slice(0, 10) : null,
        fechaRegistro: p.createdAt,
        matriculados: p.matriculados,
        retirados: p.retirados,
        cancelados: p.cancelados,
        enFormacion: p.enFormacion,
        enProcesoCancelacion: p.enProcesoCancelacion,
        participando: p.participando,
        observacion: p.observacion,
        periodo: p.periodo,
        registradoPor: p.registradoPor,
      })),
    };
  }
}

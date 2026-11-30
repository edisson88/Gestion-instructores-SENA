import { Injectable } from '@nestjs/common';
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
        fichas: [],
      };
    }

    const [fichasDb, asignaciones, juicios, lineasBase] = await Promise.all([
      this.prisma.ficha.findMany({
        where: { estado: 'ACTIVA' },
        orderBy: { numero: 'asc' },
      }),
      this.prisma.asignacionFicha.findMany({
        where: { periodoId: periodo.id, activa: true },
        include: {
          usuario: { select: { id: true, nombreCompleto: true, email: true } },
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
    ]);

    const juicioPorFicha = new Map(juicios.map((j) => [j.fichaId, j]));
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

    const fichas = fichasDb.map((ficha) => {
      const asigs = asigPorFicha.get(ficha.id) ?? [];
      const vocero = asigs.find((a) => a.rol.codigo === 'VOCERO')?.usuario ?? null;
      const transversales = asigs.filter((a) => a.rol.codigo === 'TRANSVERSAL').map((a) => a.usuario);
      const complementarios = asigs.filter((a) => a.rol.codigo === 'COMPLEMENTARIO').map((a) => a.usuario);
      const etapaProductiva = asigs.filter((a) => a.rol.codigo === 'ETAPA_PRODUCTIVA').map((a) => a.usuario);
      const juicio = juicioPorFicha.get(ficha.id) ?? null;
      const soporte = juicio?.soportes[0] ?? null;
      const lb = lineaBasePorFicha.get(ficha.id) ?? null;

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
      fichas,
    };
  }
}

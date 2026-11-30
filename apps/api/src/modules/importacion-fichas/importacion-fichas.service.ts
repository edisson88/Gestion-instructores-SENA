import * as fs from 'node:fs';
import * as path from 'node:path';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  normalizarNivelFormacion,
  normalizarProgramaFormacion,
  normalizeEmail,
  normalizeText,
} from '../../common/utils/normalize';
import type { AuthUser } from '../../common/auth/auth.decorators';
import { ConfirmarImportacionFichasDto, RevisarLineaBaseDto } from './importacion-fichas.dto';

export interface PropuestaInstructorJson {
  nombreEnFuente: string | null;
  emailCoincidenciaExacta: string | null;
  coincidencia: 'EXACTA' | 'PENDIENTE_REVISION' | string;
}

export interface FichaBaseJsonItem {
  numero: string;
  filaExcel: number;
  programaEnFuente: string;
  nivelEnFuente: string | null;
  voceroPropuesto: PropuestaInstructorJson;
  etapaPracticaPropuesto: PropuestaInstructorJson;
  estadisticasIniciales: {
    matriculados: number | null;
    retirados: number | null;
    cancelados: number | null;
    enFormacion: number | null;
    enProcesoCancelacion: number | null;
    participando: number | null;
  };
  fechasEnFuente: {
    inicioLectiva: string | null;
    finLectiva: string | null;
    finProductiva: string | null;
    finFicha: string | null;
  };
  alertas: string[];
  requiereRevision: boolean;
}

export interface ArchivoFichasBaseJson {
  versionFormato: number;
  fuente: string;
  fechaCorteFuente: string | null;
  periodoCodigo: string | null;
  generadoEnUtc: string;
  nota: string;
  resumen: {
    fichas: number;
    filasExcluidas: { filaExcel: number; motivo: string }[];
    conteoAlertas: Record<string, number>;
    vocerosConCoincidenciaExacta: number;
    etapaPracticaConCoincidenciaExacta: number;
  };
  fichas: FichaBaseJsonItem[];
}

const ALERTAS_INCONSISTENCIA = new Set([
  'MATRICULADOS_DIFIERE_DE_SUMATORIA_ESTADOS',
  'ESTADO_SUPERA_MATRICULADOS',
  'PARTICIPANDO_DIFIERE_DE_FORMACION_MENOS_PROCESO',
  'PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS',
]);

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(`${raw}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

@Injectable()
export class ImportacionFichasService {
  constructor(private readonly prisma: PrismaService) {}

  leerArchivoBase(): ArchivoFichasBaseJson {
    const candidates = [
      path.resolve(process.cwd(), 'data', 'fichas_base_para_importar.json'),
      path.resolve(process.cwd(), '..', '..', 'data', 'fichas_base_para_importar.json'),
      path.resolve(__dirname, '..', '..', '..', '..', '..', 'data', 'fichas_base_para_importar.json'),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) {
      throw new NotFoundException('No se encontró data/fichas_base_para_importar.json en el proyecto.');
    }
    const raw = fs.readFileSync(found, 'utf8');
    return JSON.parse(raw) as ArchivoFichasBaseJson;
  }

  async previsualizar() {
    const data = this.leerArchivoBase();
    const numeros = data.fichas.map((f) => f.numero.trim());

    const emailsExactos = Array.from(
      new Set(
        data.fichas
          .flatMap((f) => [
            f.voceroPropuesto.coincidencia === 'EXACTA' ? f.voceroPropuesto.emailCoincidenciaExacta : null,
            f.etapaPracticaPropuesto.coincidencia === 'EXACTA'
              ? f.etapaPracticaPropuesto.emailCoincidenciaExacta
              : null,
          ])
          .filter((e): e is string => Boolean(e))
          .map(normalizeEmail),
      ),
    );

    const [fichasExistentes, lineasBaseExistentes, instructoresExactos] = await Promise.all([
      this.prisma.ficha.findMany({
        where: { numero: { in: numeros } },
        select: { id: true, numero: true, programaFormacion: true, nivelFormacion: true },
      }),
      this.prisma.lineaBaseFicha.findMany({
        where: { fuente: data.fuente, ficha: { numero: { in: numeros } } },
        select: { id: true, estadoRevision: true, ficha: { select: { numero: true } } },
      }),
      emailsExactos.length
        ? this.prisma.usuario.findMany({
            where: {
              email: { in: emailsExactos },
              estado: 'ACTIVO',
              rolSistema: { codigo: 'INSTRUCTOR' },
            },
            select: { id: true, email: true, nombreCompleto: true },
          })
        : Promise.resolve([]),
    ]);

    const fichaMap = new Map(fichasExistentes.map((f) => [f.numero, f]));
    const lineaBaseMap = new Map(lineasBaseExistentes.map((lb) => [lb.ficha.numero, lb]));
    const instructorByEmail = new Map(instructoresExactos.map((u) => [u.email, u]));

    let nuevas = 0;
    let existentes = 0;
    let incompletas = 0;
    let inconsistentes = 0;
    let programaYNivelInvertidos = 0;
    let conLineaBaseExistente = 0;
    let vocerosExactosEncontrados = 0;
    let etapaPracticaExactosEncontrados = 0;

    const fichas = data.fichas.map((item) => {
      const fichaDb = fichaMap.get(item.numero) ?? null;
      const lineaBaseDb = lineaBaseMap.get(item.numero) ?? null;
      const estadoExistencia = fichaDb ? ('EXISTENTE' as const) : ('NUEVA' as const);
      if (fichaDb) existentes++;
      else nuevas++;
      if (lineaBaseDb) conLineaBaseExistente++;

      const esIncompleta = item.alertas.includes('ESTADISTICAS_INCOMPLETAS');
      const esInconsistente = item.alertas.some((a) => ALERTAS_INCONSISTENCIA.has(a));
      const esInvertida = item.alertas.includes('PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS');
      if (esIncompleta) incompletas++;
      if (esInconsistente) inconsistentes++;
      if (esInvertida) programaYNivelInvertidos++;

      // Solo se usa el correo cuando coincidencia === 'EXACTA' y existe como INSTRUCTOR activo.
      const voceroEmail =
        item.voceroPropuesto.coincidencia === 'EXACTA' && item.voceroPropuesto.emailCoincidenciaExacta
          ? normalizeEmail(item.voceroPropuesto.emailCoincidenciaExacta)
          : null;
      const voceroUsuario = voceroEmail ? (instructorByEmail.get(voceroEmail) ?? null) : null;
      if (voceroUsuario) vocerosExactosEncontrados++;

      const epEmail =
        item.etapaPracticaPropuesto.coincidencia === 'EXACTA' &&
        item.etapaPracticaPropuesto.emailCoincidenciaExacta
          ? normalizeEmail(item.etapaPracticaPropuesto.emailCoincidenciaExacta)
          : null;
      const epUsuario = epEmail ? (instructorByEmail.get(epEmail) ?? null) : null;
      if (epUsuario) etapaPracticaExactosEncontrados++;

      return {
        ...item,
        estadoExistencia,
        fichaActual: fichaDb,
        lineaBaseExistente: lineaBaseDb ? { id: lineaBaseDb.id, estadoRevision: lineaBaseDb.estadoRevision } : null,
        esIncompleta,
        esInconsistente,
        programaYNivelInvertidos: esInvertida,
        voceroResuelto: voceroUsuario,
        etapaPracticaResuelto: epUsuario,
      };
    });

    return {
      fuente: data.fuente,
      fechaCorteFuente: null,
      nota: data.nota,
      generadoEnUtc: data.generadoEnUtc,
      resumen: {
        totalFichas: data.fichas.length,
        nuevas,
        existentes,
        incompletas,
        inconsistentes,
        programaYNivelInvertidos,
        conLineaBaseExistente,
        vocerosExactosEncontrados,
        vocerosPendientesSeleccion: data.fichas.length - vocerosExactosEncontrados,
        etapaPracticaExactosEncontrados,
        etapaPracticaPendientesSeleccion: data.fichas.length - etapaPracticaExactosEncontrados,
        filasExcluidas: data.resumen.filasExcluidas,
        conteoAlertas: data.resumen.conteoAlertas,
      },
      fichas,
    };
  }

  /**
   * Importación transaccional e idempotente de fichas y su línea base.
   * - Nunca genera ni modifica contraseñas.
   * - Nunca sobrescribe informes de instructores ni datos más recientes de fichas existentes.
   * - Si crearAsignaciones=true exige periodoId y usa roles reales VOCERO y ETAPA_PRODUCTIVA.
   */
  async confirmar(actor: AuthUser, dto: ConfirmarImportacionFichasDto) {
    const data = this.leerArchivoBase();
    const crearAsignaciones = Boolean(dto.crearAsignaciones);

    if (crearAsignaciones && !dto.periodoId) {
      throw new BadRequestException(
        'Debe seleccionar un periodo de reporte antes de crear asignaciones de instructores.',
      );
    }

    const correccionesMap = new Map(
      (dto.correccionesProgramaNivel ?? []).map((c) => [c.numero.trim(), c]),
    );

    const manualVoceroMap = new Map<string, string>();
    const manualEpMap = new Map<string, string>();
    for (const a of dto.asignacionesManuales ?? []) {
      if (a.rol === 'VOCERO') manualVoceroMap.set(a.numero.trim(), a.usuarioId);
      if (a.rol === 'ETAPA_PRODUCTIVA') manualEpMap.set(a.numero.trim(), a.usuarioId);
    }

    return this.prisma.$transaction(
      async (tx) => {
        let rolVoceroId: string | null = null;
        let rolEtapaProdId: string | null = null;

        if (crearAsignaciones && dto.periodoId) {
          const periodo = await tx.periodoReporte.findUnique({ where: { id: dto.periodoId } });
          if (!periodo) throw new NotFoundException('Periodo de reporte no encontrado.');

          const [rolVocero, rolEtapaProd] = await Promise.all([
            tx.rol.findFirst({ where: { codigo: 'VOCERO', ambito: 'FICHA', activo: true } }),
            tx.rol.findFirst({ where: { codigo: 'ETAPA_PRODUCTIVA', ambito: 'FICHA', activo: true } }),
          ]);
          if (!rolVocero || !rolEtapaProd) {
            throw new BadRequestException('Faltan los roles de ficha VOCERO o ETAPA_PRODUCTIVA en el catálogo.');
          }
          rolVoceroId = rolVocero.id;
          rolEtapaProdId = rolEtapaProd.id;
        }

        // Cargar instructores activos y estado actual en lote (evita N+1 y timeouts en Neon)
        const numeros = data.fichas.map((f) => f.numero.trim());
        const [instructores, fichasIniciales] = await Promise.all([
          tx.usuario.findMany({
            where: { estado: 'ACTIVO', rolSistema: { codigo: 'INSTRUCTOR' } },
            select: { id: true, email: true, nombreCompleto: true },
          }),
          tx.ficha.findMany({
            where: { numero: { in: numeros } },
          }),
        ]);
        const instByEmail = new Map(instructores.map((u) => [u.email, u]));
        const instById = new Map(instructores.map((u) => [u.id, u]));
        const fichaMap = new Map(fichasIniciales.map((f) => [f.numero, f]));

        let fichasCreadas = 0;
        let fichasExistentes = 0;
        let fichasActualizadasPorCorreccion = 0;
        const fichasInvertidasPendientes: string[] = [];

        // 1. Crear fichas nuevas en lote
        const fichasParaCrear: { numero: string; programaFormacion: string; nivelFormacion: string | null }[] = [];
        const fichasParaCorregir: { id: string; programaFormacion: string; nivelFormacion: string | null }[] = [];

        for (const item of data.fichas) {
          const numero = item.numero.trim();
          const correccion = correccionesMap.get(numero);
          const esInvertida = item.alertas.includes('PROGRAMA_Y_NIVEL_PARECEN_INVERTIDOS');
          const existente = fichaMap.get(numero);

          if (!existente) {
            fichasParaCrear.push({
              numero,
              programaFormacion: correccion
                ? normalizarProgramaFormacion(correccion.programaFormacion)
                : esInvertida
                  ? item.programaEnFuente.trim()
                  : normalizarProgramaFormacion(item.programaEnFuente),
              nivelFormacion: correccion
                ? normalizarNivelFormacion(correccion.nivelFormacion)
                : esInvertida
                  ? normalizeText(item.nivelEnFuente)
                  : normalizarNivelFormacion(item.nivelEnFuente),
            });
            fichasCreadas++;
            if (esInvertida && !correccion) fichasInvertidasPendientes.push(numero);
          } else {
            fichasExistentes++;
            if (correccion) {
              fichasParaCorregir.push({
                id: existente.id,
                programaFormacion: normalizarProgramaFormacion(correccion.programaFormacion),
                nivelFormacion: normalizarNivelFormacion(correccion.nivelFormacion),
              });
            } else if (esInvertida) {
              fichasInvertidasPendientes.push(numero);
            }
          }
        }

        if (fichasParaCrear.length > 0) {
          await tx.ficha.createMany({ data: fichasParaCrear, skipDuplicates: true });
          const recienCreadas = await tx.ficha.findMany({
            where: { numero: { in: fichasParaCrear.map((f) => f.numero) } },
          });
          for (const f of recienCreadas) fichaMap.set(f.numero, f);
        }

        for (const c of fichasParaCorregir) {
          await tx.ficha.update({
            where: { id: c.id },
            data: { programaFormacion: c.programaFormacion, nivelFormacion: c.nivelFormacion },
          });
          fichasActualizadasPorCorreccion++;
        }

        // 2. Líneas base en lote (idempotente por fichaId + fuente)
        const fichaIds = Array.from(fichaMap.values()).map((f) => f.id);
        const lbsExistentes = await tx.lineaBaseFicha.findMany({
          where: { fuente: data.fuente, fichaId: { in: fichaIds } },
          select: { fichaId: true },
        });
        const lbSet = new Set(lbsExistentes.map((l) => l.fichaId));

        const lbsParaCrear = [];
        let lineasBaseExistentes = 0;
        for (const item of data.fichas) {
          const ficha = fichaMap.get(item.numero.trim());
          if (!ficha) continue;
          if (lbSet.has(ficha.id)) {
            lineasBaseExistentes++;
          } else {
            lbsParaCrear.push({
              fichaId: ficha.id,
              fuente: data.fuente,
              filaExcel: item.filaExcel,
              fechaCorte: null,
              programaEnFuente: item.programaEnFuente,
              nivelEnFuente: item.nivelEnFuente,
              voceroNombreFuente: item.voceroPropuesto.nombreEnFuente,
              voceroEmailExacto: item.voceroPropuesto.emailCoincidenciaExacta,
              voceroCoincidencia: item.voceroPropuesto.coincidencia,
              etapaPracticaNombreFuente: item.etapaPracticaPropuesto.nombreEnFuente,
              etapaPracticaEmailExacto: item.etapaPracticaPropuesto.emailCoincidenciaExacta,
              etapaPracticaCoincidencia: item.etapaPracticaPropuesto.coincidencia,
              matriculados: item.estadisticasIniciales.matriculados,
              retirados: item.estadisticasIniciales.retirados,
              cancelados: item.estadisticasIniciales.cancelados,
              enFormacion: item.estadisticasIniciales.enFormacion,
              enProcesoCancelacion: item.estadisticasIniciales.enProcesoCancelacion,
              participando: item.estadisticasIniciales.participando,
              inicioLectiva: parseOptionalDate(item.fechasEnFuente.inicioLectiva),
              finLectiva: parseOptionalDate(item.fechasEnFuente.finLectiva),
              finProductiva: parseOptionalDate(item.fechasEnFuente.finProductiva),
              finFicha: parseOptionalDate(item.fechasEnFuente.finFicha),
              alertas: item.alertas,
              requiereRevision: item.requiereRevision,
              estadoRevision: 'PENDIENTE_REVISION' as const,
              importadoPorId: actor.id,
            });
          }
        }

        if (lbsParaCrear.length > 0) {
          await tx.lineaBaseFicha.createMany({ data: lbsParaCrear, skipDuplicates: true });
          const nuevasLbs = await tx.lineaBaseFicha.findMany({
            where: { fuente: data.fuente, fichaId: { in: lbsParaCrear.map((l) => l.fichaId) } },
            select: {
              id: true,
              fichaId: true,
              fechaCorte: true,
              matriculados: true,
              retirados: true,
              cancelados: true,
              enFormacion: true,
              enProcesoCancelacion: true,
              participando: true,
            },
          });
          if (nuevasLbs.length > 0) {
            await tx.historialEstadisticaFicha.createMany({
              data: nuevasLbs.map((lb) => ({
                fichaId: lb.fichaId,
                periodoId: dto.periodoId ?? null,
                lineaBaseId: lb.id,
                origen: 'IMPORTACION_INICIAL' as const,
                fechaCorte: lb.fechaCorte,
                matriculados: lb.matriculados,
                retirados: lb.retirados,
                cancelados: lb.cancelados,
                enFormacion: lb.enFormacion,
                enProcesoCancelacion: lb.enProcesoCancelacion,
                participando: lb.participando,
                registradoPorId: actor.id,
              })),
            });
          }
        }
        const lineasBaseCreadas = lbsParaCrear.length;

        // 3. Propuestas de asignación en lote (solo si se confirmó con periodoId)
        let asignacionesVoceroCreadas = 0;
        let asignacionesVoceroYaExistentes = 0;
        let asignacionesVoceroPendientes = 0;
        let asignacionesEtapaProdCreadas = 0;
        let asignacionesEtapaProdYaExistentes = 0;
        let asignacionesEtapaProdPendientes = 0;
        const conflictosVoceroExistente: { numero: string; voceroActual: string }[] = [];

        if (crearAsignaciones && dto.periodoId && rolVoceroId && rolEtapaProdId) {
          const asigsPeriodo = await tx.asignacionFicha.findMany({
            where: { periodoId: dto.periodoId, fichaId: { in: fichaIds } },
            include: { usuario: { select: { nombreCompleto: true } } },
          });

          const voceroActivoPorFicha = new Map<string, { usuarioId: string; nombre: string }>();
          const asigPorClave = new Map<string, { id: string; activa: boolean }>();

          for (const a of asigsPeriodo) {
            asigPorClave.set(`${a.usuarioId}:${a.fichaId}:${a.rolId}`, { id: a.id, activa: a.activa });
            if (a.rolId === rolVoceroId && a.activa) {
              voceroActivoPorFicha.set(a.fichaId, {
                usuarioId: a.usuarioId,
                nombre: a.usuario.nombreCompleto,
              });
            }
          }

          const asigsParaCrear: {
            usuarioId: string;
            fichaId: string;
            periodoId: string;
            rolId: string;
            activa: boolean;
            asignadaPorId: string;
          }[] = [];
          const asigsParaReactivar: string[] = [];

          for (const item of data.fichas) {
            const numero = item.numero.trim();
            const ficha = fichaMap.get(numero);
            if (!ficha) continue;

            // VOCERO
            const manualVoceroId = manualVoceroMap.get(numero);
            const exactoVocero =
              item.voceroPropuesto.coincidencia === 'EXACTA' && item.voceroPropuesto.emailCoincidenciaExacta
                ? instByEmail.get(normalizeEmail(item.voceroPropuesto.emailCoincidenciaExacta))
                : undefined;
            const voceroTargetId =
              manualVoceroId && instById.has(manualVoceroId) ? manualVoceroId : exactoVocero?.id;

            if (!voceroTargetId) {
              asignacionesVoceroPendientes++;
            } else {
              const voceroActivo = voceroActivoPorFicha.get(ficha.id);
              if (voceroActivo) {
                if (voceroActivo.usuarioId === voceroTargetId) {
                  asignacionesVoceroYaExistentes++;
                } else {
                  conflictosVoceroExistente.push({ numero, voceroActual: voceroActivo.nombre });
                  asignacionesVoceroPendientes++;
                }
              } else {
                const clave = `${voceroTargetId}:${ficha.id}:${rolVoceroId}`;
                const prev = asigPorClave.get(clave);
                if (prev) {
                  if (!prev.activa) asigsParaReactivar.push(prev.id);
                } else {
                  asigsParaCrear.push({
                    usuarioId: voceroTargetId,
                    fichaId: ficha.id,
                    periodoId: dto.periodoId,
                    rolId: rolVoceroId,
                    activa: true,
                    asignadaPorId: actor.id,
                  });
                }
                voceroActivoPorFicha.set(ficha.id, {
                  usuarioId: voceroTargetId,
                  nombre: instById.get(voceroTargetId)?.nombreCompleto ?? '',
                });
                asignacionesVoceroCreadas++;
              }
            }

            // ETAPA_PRODUCTIVA
            const manualEpId = manualEpMap.get(numero);
            const exactoEp =
              item.etapaPracticaPropuesto.coincidencia === 'EXACTA' &&
              item.etapaPracticaPropuesto.emailCoincidenciaExacta
                ? instByEmail.get(normalizeEmail(item.etapaPracticaPropuesto.emailCoincidenciaExacta))
                : undefined;
            const epTargetId = manualEpId && instById.has(manualEpId) ? manualEpId : exactoEp?.id;

            if (!epTargetId) {
              asignacionesEtapaProdPendientes++;
            } else {
              const clave = `${epTargetId}:${ficha.id}:${rolEtapaProdId}`;
              const prev = asigPorClave.get(clave);
              if (prev && prev.activa) {
                asignacionesEtapaProdYaExistentes++;
              } else {
                if (prev) {
                  asigsParaReactivar.push(prev.id);
                } else {
                  asigsParaCrear.push({
                    usuarioId: epTargetId,
                    fichaId: ficha.id,
                    periodoId: dto.periodoId,
                    rolId: rolEtapaProdId,
                    activa: true,
                    asignadaPorId: actor.id,
                  });
                }
                asignacionesEtapaProdCreadas++;
              }
            }
          }

          if (asigsParaCrear.length > 0) {
            await tx.asignacionFicha.createMany({ data: asigsParaCrear, skipDuplicates: true });
          }
          if (asigsParaReactivar.length > 0) {
            await tx.asignacionFicha.updateMany({
              where: { id: { in: asigsParaReactivar } },
              data: { activa: true, asignadaPorId: actor.id },
            });
          }
        } else {
          asignacionesVoceroPendientes = data.fichas.length;
          asignacionesEtapaProdPendientes = data.fichas.length;
        }

        return {
          fuente: data.fuente,
          periodoId: dto.periodoId ?? null,
          crearAsignaciones,
          fichasCreadas,
          fichasExistentes,
          fichasActualizadasPorCorreccion,
          lineasBaseCreadas,
          lineasBaseExistentes,
          asignacionesVoceroCreadas,
          asignacionesVoceroYaExistentes,
          asignacionesVoceroPendientes,
          asignacionesEtapaProdCreadas,
          asignacionesEtapaProdYaExistentes,
          asignacionesEtapaProdPendientes,
          conflictosVoceroExistente,
          fichasInvertidasPendientes,
          conteoAlertas: data.resumen.conteoAlertas,
        };
      },
      { maxWait: 10000, timeout: 60000 },
    );
  }

  async revisarLineaBase(actor: AuthUser, id: string, dto: RevisarLineaBaseDto) {
    const lb = await this.prisma.lineaBaseFicha.findUnique({ where: { id } });
    if (!lb) throw new NotFoundException('Registro de línea base no encontrado.');

    return this.prisma.$transaction(async (tx) => {
      if (dto.actualizarFicha && dto.programaFormacion?.trim()) {
        await tx.ficha.update({
          where: { id: lb.fichaId },
          data: {
            programaFormacion: dto.programaFormacion.trim(),
            nivelFormacion:
              dto.nivelFormacion !== undefined ? normalizeText(dto.nivelFormacion) : undefined,
          },
        });
      }

      return tx.lineaBaseFicha.update({
        where: { id },
        data: {
          estadoRevision: dto.estadoRevision,
          observacionRevision: normalizeText(dto.observacionRevision),
          revisadoPorId: actor.id,
          revisadoEn: new Date(),
        },
      });
    });
  }
}

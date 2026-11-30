export type RolSistema = 'ADMIN' | 'COORDINADOR' | 'INSTRUCTOR';
export type RolAsignacion = 'VOCERO' | 'TRANSVERSAL' | 'COMPLEMENTARIO' | 'ETAPA_PRODUCTIVA';
export type EstadoInforme = 'BORRADOR' | 'ENVIADO';
export type EstadoDiligenciamiento = 'SIN_DILIGENCIAR' | EstadoInforme;
export type EstadoSoporte = 'PENDIENTE' | 'VERIFICADO' | 'DEVUELTO';
export type EstadoPeriodo = 'ABIERTO' | 'CERRADO';
export type TipoDocumento = 'CC' | 'CE' | 'TI' | 'PPT' | 'PASAPORTE' | 'OTRO';

export function isGestionRole(rol: RolSistema | undefined): boolean {
  return rol === 'ADMIN' || rol === 'COORDINADOR';
}

export interface AuthUser {
  id: string;
  email: string;
  nombreCompleto: string;
  rolSistema: RolSistema;
  rolSistemaNombre?: string;
  debeCambiarPassword: boolean;
}

export interface Periodo {
  id: string;
  codigo: string;
  nombre: string;
  fechaInicio?: string;
  fechaFin?: string;
  estado: EstadoPeriodo;
}

export interface FichaResumen {
  id: string;
  numero: string;
  programaFormacion: string;
  nivelFormacion: string | null;
  jornada: string | null;
  sede: string | null;
}

export interface SoporteResumen {
  id: string;
  url: string;
  tipoSoporte?: string;
  descripcion?: string | null;
  estado: EstadoSoporte;
  observacionRevision: string | null;
  revisadoEn: string | null;
  createdAt?: string;
  registradoPor?: { id: string; nombreCompleto: string; email: string };
  revisadoPor?: { id: string; nombreCompleto: string; email: string } | null;
}

export interface InstructorFichaItem {
  ficha: FichaResumen;
  roles: RolAsignacion[];
  estadoJuicios: EstadoDiligenciamiento;
  ultimaActualizacion: string | null;
  juicioResumen: {
    fechaCorte: string | null;
    cantidadEvaluados: number | null;
    cantidadJuiciosCompletos: number | null;
    cantidadJuiciosPendientes: number | null;
    enviadoEn: string | null;
  } | null;
  soporteVigente: SoporteResumen | null;
  lineaBase?: LineaBaseResumen | null;
}

export interface MisFichasResponse {
  periodo: Periodo | null;
  fichas: InstructorFichaItem[];
}

export interface JuicioDetalleResponse {
  ficha: FichaResumen;
  periodo: Periodo;
  misRoles: RolAsignacion[];
  puedeEditar: boolean;
  diligenciado: boolean;
  juicio: {
    id: string;
    fechaCorte: string | null;
    cantidadEvaluados: number | null;
    cantidadJuiciosCompletos: number | null;
    cantidadJuiciosPendientes: number | null;
    observaciones: string | null;
    estado: EstadoInforme;
    enviadoEn: string | null;
    registradoPor: { id: string; nombreCompleto: string } | null;
    actualizadoPor: { id: string; nombreCompleto: string } | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  soporteVigente: SoporteResumen | null;
  historialSoportes: SoporteResumen[];
}

export interface CoordinacionFichaRow {
  ficha: FichaResumen;
  vocero: { id: string; nombreCompleto: string; email: string } | null;
  transversales: { id: string; nombreCompleto: string; email: string }[];
  complementarios?: { id: string; nombreCompleto: string; email: string }[];
  etapaProductiva?: { id: string; nombreCompleto: string; email: string }[];
  estadoDiligenciamiento: EstadoDiligenciamiento;
  ultimaActualizacion: string | null;
  actualizadoPor: { id: string; nombreCompleto: string } | null;
  juicio: {
    id: string;
    fechaCorte: string | null;
    cantidadEvaluados: number | null;
    cantidadJuiciosCompletos: number | null;
    cantidadJuiciosPendientes: number | null;
    observaciones: string | null;
    enviadoEn: string | null;
  } | null;
  soporteVigente: SoporteResumen | null;
  lineaBase?: LineaBaseResumen | null;
}

export interface LineaBaseResumen {
  id: string;
  fuente: string;
  filaExcel: number;
  fechaCorte: string | null;
  programaEnFuente: string;
  nivelEnFuente: string | null;
  matriculados: number | null;
  retirados: number | null;
  cancelados: number | null;
  enFormacion: number | null;
  enProcesoCancelacion: number | null;
  participando: number | null;
  inicioLectiva?: string | null;
  finLectiva?: string | null;
  finProductiva?: string | null;
  finFicha?: string | null;
  alertas: string[];
  requiereRevision: boolean;
  estadoRevision: 'PENDIENTE_REVISION' | 'REVISADO' | 'DESCARTADO';
  observacionRevision: string | null;
}

export interface FichaBasePreviewItem {
  numero: string;
  filaExcel: number;
  programaEnFuente: string;
  nivelEnFuente: string | null;
  voceroPropuesto: {
    nombreEnFuente: string | null;
    emailCoincidenciaExacta: string | null;
    coincidencia: string;
  };
  etapaPracticaPropuesto: {
    nombreEnFuente: string | null;
    emailCoincidenciaExacta: string | null;
    coincidencia: string;
  };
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
  estadoExistencia: 'NUEVA' | 'EXISTENTE';
  fichaActual: { id: string; numero: string; programaFormacion: string; nivelFormacion: string | null } | null;
  lineaBaseExistente: { id: string; estadoRevision: string } | null;
  esIncompleta: boolean;
  esInconsistente: boolean;
  programaYNivelInvertidos: boolean;
  voceroResuelto: { id: string; email: string; nombreCompleto: string } | null;
  etapaPracticaResuelto: { id: string; email: string; nombreCompleto: string } | null;
}

export interface PrevisualizacionFichasResponse {
  fuente: string;
  fechaCorteFuente: string | null;
  nota: string;
  generadoEnUtc: string;
  resumen: {
    totalFichas: number;
    nuevas: number;
    existentes: number;
    incompletas: number;
    inconsistentes: number;
    programaYNivelInvertidos: number;
    conLineaBaseExistente: number;
    vocerosExactosEncontrados: number;
    vocerosPendientesSeleccion: number;
    etapaPracticaExactosEncontrados: number;
    etapaPracticaPendientesSeleccion: number;
    filasExcluidas: { filaExcel: number; motivo: string }[];
    conteoAlertas: Record<string, number>;
  };
  fichas: FichaBasePreviewItem[];
}

export interface ConfirmacionImportacionFichasResponse {
  fuente: string;
  periodoId: string | null;
  crearAsignaciones: boolean;
  fichasCreadas: number;
  fichasExistentes: number;
  fichasActualizadasPorCorreccion: number;
  lineasBaseCreadas: number;
  lineasBaseExistentes: number;
  asignacionesVoceroCreadas: number;
  asignacionesVoceroYaExistentes: number;
  asignacionesVoceroPendientes: number;
  asignacionesEtapaProdCreadas: number;
  asignacionesEtapaProdYaExistentes: number;
  asignacionesEtapaProdPendientes: number;
  conflictosVoceroExistente: { numero: string; voceroActual: string }[];
  fichasInvertidasPendientes: string[];
  conteoAlertas: Record<string, number>;
}

export interface CoordinacionDashboardResponse {
  periodo: Periodo | null;
  solicitudesPendientes: number;
  metricas: {
    totalFichas: number;
    fichasDiligenciadas: number;
    fichasSinDiligenciar: number;
    fichasBorrador: number;
    fichasEnviadas: number;
    soportesSinRegistrar: number;
    soportesPendientes: number;
    soportesVerificados: number;
    soportesDevueltos: number;
    totalEvaluados: number | null;
    fichasConEvaluados: number;
    totalJuiciosCompletos: number | null;
    fichasConCompletos: number;
    totalJuiciosPendientes: number | null;
    fichasConPendientes: number;
  } | null;
  fichas: CoordinacionFichaRow[];
}

export interface SolicitudRegistroItem {
  id: string;
  nombreCompleto: string;
  email: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  telefono: string | null;
  areaFormacion: string | null;
  fichasDeclaradas: string | null;
  mensaje: string | null;
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  observacionRevision: string | null;
  createdAt: string;
}

export interface RolCatalogoItem {
  id: string;
  codigo: string;
  nombre: string;
  ambito: 'SISTEMA' | 'FICHA';
  descripcion: string | null;
}

export interface UsuarioItem {
  id: string;
  email: string;
  nombreCompleto: string;
  rolSistema: { id: string; codigo: RolSistema; nombre: string };
  estado: 'ACTIVO' | 'INACTIVO';
  debeCambiarPassword: boolean;
  ultimoAcceso: string | null;
  createdAt: string;
  perfilInstructor: {
    tipoDocumento: TipoDocumento;
    numeroDocumento: string;
    telefono: string | null;
    areaFormacion: string | null;
    rolFuente: string | null;
  } | null;
}

export interface FichaAdminItem extends FichaResumen {
  estado: 'ACTIVA' | 'INACTIVA';
  createdAt?: string;
}

export interface AsignacionItem {
  id: string;
  usuarioId: string;
  fichaId: string;
  periodoId: string;
  activa: boolean;
  usuario: { id: string; nombreCompleto: string; email: string };
  ficha: { id: string; numero: string; programaFormacion: string };
  periodo: { id: string; codigo: string };
  rol: { id: string; codigo: RolAsignacion; nombre: string };
}

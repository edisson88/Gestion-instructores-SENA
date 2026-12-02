export type RolSistema = 'ADMIN' | 'COORDINADOR' | 'INSTRUCTOR';
export type RolAsignacion = 'VOCERO' | 'TRANSVERSAL' | 'COMPLEMENTARIO' | 'ETAPA_PRODUCTIVA';
export type EstadoInforme = 'BORRADOR' | 'ENVIADO';
export type EstadoDiligenciamiento = 'SIN_DILIGENCIAR' | EstadoInforme;
export type EstadoSoporte = 'PENDIENTE' | 'VERIFICADO' | 'DEVUELTO';
export type EstadoPeriodo = 'ABIERTO' | 'CERRADO';
export type TipoDocumento = 'CC' | 'CE' | 'TI' | 'PPT' | 'PASAPORTE' | 'OTRO';
export type TipoSoporteVocero =
  | 'REGISTRO_VOCERO'
  | 'REPORTE_CANCELACION'
  | 'CONDICIONAMIENTO'
  | 'ANALISIS_VOCERO';
export type TipoSoporteTransversalFicha = 'REGISTRO_TRANSVERSAL' | 'EVIDENCIA_PENDIENTE';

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
  informeVoceroResumen?: {
    estado: EstadoInforme;
    totalCancelaciones: number;
    totalCondicionamientos: number;
    tieneAnalisis: boolean;
    totalSoportesVigentes: number;
    updatedAt: string;
  } | null;
  informeTransversalResumen?: {
    estado: EstadoInforme;
    totalAprendicesPendientes: number;
    cantidadInscritos?: number | null;
    cantidadCertificados?: number | null;
    cantidadCancelados?: number | null;
    totalSoportesVigentes: number;
    updatedAt: string;
  } | null;
  lineaBase?: LineaBaseResumen | null;
}

export interface MisFichasResponse {
  periodo: Periodo | null;
  analisisTransversalResumen?: {
    estado: EstadoDiligenciamiento;
    tieneSoporte: boolean;
    estadoSoporte: EstadoSoporte | null;
    updatedAt: string | null;
  } | null;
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
  vocero: { id: string; nombreCompleto: string; email: string; rolFuente?: string | null } | null;
  transversales: { id: string; nombreCompleto: string; email: string; rolFuente?: string | null }[];
  complementarios?: { id: string; nombreCompleto: string; email: string; rolFuente?: string | null }[];
  etapaProductiva?: { id: string; nombreCompleto: string; email: string; rolFuente?: string | null }[];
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
  informeVocero?: {
    id: string;
    estado: EstadoInforme;
    cantidadAprendices: number | null;
    cantidadActivos: number | null;
    totalCancelaciones: number;
    totalCondicionamientos: number;
    tieneAnalisis: boolean;
    enviadoEn: string | null;
    updatedAt: string;
    actualizadoPor: { id: string; nombreCompleto: string } | null;
    soportesVigentes: SoporteResumen[];
  } | null;
}

export interface ReporteCancelacionItem {
  id: string;
  tipoDocumentoAprendiz: TipoDocumento;
  numeroDocumentoAprendiz: string;
  nombreAprendiz: string;
  motivo: string;
  fechaReporte: string | null;
  observaciones: string | null;
  createdAt: string;
}

export interface CondicionamientoItem {
  id: string;
  tipoDocumentoAprendiz: TipoDocumento;
  numeroDocumentoAprendiz: string;
  nombreAprendiz: string;
  descripcion: string;
  fechaCondicionamiento: string | null;
  observaciones: string | null;
  createdAt: string;
}

export interface InformeVoceroDetalleResponse {
  ficha: FichaResumen;
  periodo: Periodo;
  misRoles: RolAsignacion[];
  puedeEditar: boolean;
  diligenciado: boolean;
  informe: {
    id: string;
    cantidadAprendices: number | null;
    cantidadActivos: number | null;
    observacionesGenerales: string | null;
    estado: EstadoInforme;
    enviadoEn: string | null;
    registradoPor: { id: string; nombreCompleto: string } | null;
    actualizadoPor: { id: string; nombreCompleto: string } | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  analisis: {
    id: string;
    fortalezas: string | null;
    dificultades: string | null;
    acciones: string | null;
    analisisGeneral: string | null;
    updatedAt: string;
  } | null;
  reportesCancelacion: ReporteCancelacionItem[];
  condicionamientos: CondicionamientoItem[];
  soportesVigentes: SoporteResumen[];
  historialSoportes: SoporteResumen[];
}

export interface AprendizPendienteItem {
  id: string;
  tipoDocumentoAprendiz: TipoDocumento;
  numeroDocumentoAprendiz: string;
  nombreAprendiz: string;
  evidenciasPendientes: string;
  observaciones: string | null;
  createdAt: string;
}

export interface OtroInformeTransversalItem {
  id: string;
  instructor: { id: string; nombreCompleto: string; email: string };
  roles: RolAsignacion[];
  cantidadAprendices: number | null;
  cantidadInscritos?: number | null;
  cantidadCertificados?: number | null;
  cantidadCancelados?: number | null;
  competencias: string | null;
  observaciones: string | null;
  estado: EstadoInforme;
  enviadoEn: string | null;
  createdAt: string;
  updatedAt: string;
  aprendicesPendientes: AprendizPendienteItem[];
}

export interface InformeTransversalDetalleResponse {
  ficha: FichaResumen;
  periodo: Periodo;
  instructor: { id: string; nombreCompleto: string; email: string } | null;
  rolesInstructor: RolAsignacion[];
  misRoles: RolAsignacion[];
  puedeEditar: boolean;
  diligenciado: boolean;
  informe: {
    id: string;
    cantidadAprendices: number | null;
    cantidadInscritos?: number | null;
    cantidadCertificados?: number | null;
    cantidadCancelados?: number | null;
    competencias: string | null;
    observaciones: string | null;
    estado: EstadoInforme;
    enviadoEn: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  aprendicesPendientes: AprendizPendienteItem[];
  soportesVigentes: SoporteResumen[];
  historialSoportes: SoporteResumen[];
  otrosInformes?: OtroInformeTransversalItem[];
}

export interface AnalisisTransversalDetalleResponse {
  periodo: Periodo;
  instructor: { id: string; nombreCompleto: string; email: string };
  puedeEditar: boolean;
  diligenciado: boolean;
  analisis: {
    id: string;
    analisisGeneral: string | null;
    dificultades: string | null;
    recomendaciones: string | null;
    estado: EstadoInforme;
    enviadoEn: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  soporteVigente: SoporteResumen | null;
  historialSoportes: SoporteResumen[];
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
  updatedAt?: string;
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
  metricasLineaBase: {
    totalFichas: number;
    conLineaBase: number;
    sinLineaBase: number;
    revisadas: number;
    pendientesRevision: number;
    totalMatriculados: number | null;
    fichasConMatriculados: number;
    totalEnFormacion: number | null;
    fichasConEnFormacion: number;
    totalParticipando: number | null;
    fichasConParticipando: number;
    totalRetirados: number | null;
    fichasConRetirados: number;
    totalCancelados: number | null;
    fichasConCancelados: number;
    totalEnProcesoCancelacion: number | null;
    fichasConEnProcesoCancelacion: number;
  } | null;
  metricasVocero?: {
    totalFichas: number;
    diligenciados: number;
    sinDiligenciar: number;
    borrador: number;
    enviados: number;
    totalCancelaciones: number;
    totalCondicionamientos: number;
    conAnalisis: number;
    soportesVerificados: number;
    soportesPendientes: number;
    soportesDevueltos: number;
  } | null;
  metricasTransversal?: {
    totalAsignaciones: number;
    diligenciados: number;
    enviados: number;
    borrador: number;
    sinDiligenciar: number;
    totalAprendicesPendientes: number;
    totalInstructores: number;
    analisisEnviados: number;
    analisisBorrador: number;
    analisisSinDiligenciar: number;
    soportesVerificados: number;
    soportesPendientes: number;
    soportesDevueltos: number;
  } | null;
  informesTransversal?: {
    ficha: { id: string; numero: string; programaFormacion: string };
    instructor: { id: string; nombreCompleto: string; email: string };
    roles: RolAsignacion[];
    estado: EstadoDiligenciamiento;
    cantidadAprendices: number | null;
    totalAprendicesPendientes: number;
    soportesVigentes: { id: string; estado: EstadoSoporte; tipoSoporte: string; url: string }[];
    updatedAt: string | null;
  }[];
  analisisTransversal?: {
    instructor: { id: string; nombreCompleto: string; email: string };
    roles: RolAsignacion[];
    totalFichas: number;
    estado: EstadoDiligenciamiento;
    soporteVigente: { id: string; estado: EstadoSoporte; url: string } | null;
    updatedAt: string | null;
  }[];
  fichas: CoordinacionFichaRow[];
}

export interface HistorialEstadisticaFichaResponse {
  ficha: {
    id: string;
    numero: string;
    programaFormacion: string;
    nivelFormacion: string | null;
  };
  puntos: {
    id: string;
    origen: string;
    fechaCorte: string | null;
    fechaRegistro: string;
    matriculados: number | null;
    retirados: number | null;
    cancelados: number | null;
    enFormacion: number | null;
    enProcesoCancelacion: number | null;
    participando: number | null;
    observacion: string | null;
    periodo: { id: string; codigo: string; nombre: string } | null;
    registradoPor: { id: string; nombreCompleto: string } | null;
  }[];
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
  /** Si coincide con usuarioId, la ficha fue autorregistrada por el instructor. */
  asignadaPorId?: string | null;
  usuario: { id: string; nombreCompleto: string; email: string };
  ficha: { id: string; numero: string; programaFormacion: string };
  periodo: { id: string; codigo: string };
  rol: { id: string; codigo: RolAsignacion; nombre: string };
}

export interface RegistrarFichaInstructorBody {
  periodoId: string;
  numero: string;
  programaFormacion: string;
  nivelFormacion?: string | null;
  jornada?: string | null;
  sede?: string | null;
  rol: RolAsignacion;
  lineaBase?: {
    matriculados: number | null;
    retirados: number | null;
    cancelados: number | null;
    enFormacion: number | null;
    enProcesoCancelacion: number | null;
    participando: number | null;
    fechaCorte: string | null;
    inicioLectiva: string | null;
    finLectiva: string | null;
    finProductiva: string | null;
    finFicha: string | null;
    observacionRevision?: string | null;
  } | null;
}

export interface RegistrarFichaInstructorResponse {
  fichaCreada: boolean;
  lineaBaseCreada: boolean;
  avisos: string[];
  ficha: FichaResumen;
  asignacion: { id: string; periodoId: string; periodoCodigo: string; rol: RolAsignacion };
}

export interface FichaDisponibleInstructorItem extends FichaResumen {
  lineaBase: {
    matriculados: number | null;
    retirados: number | null;
    cancelados: number | null;
    enFormacion: number | null;
    enProcesoCancelacion: number | null;
    participando: number | null;
    inicioLectiva: string | null;
    finLectiva: string | null;
    finFicha: string | null;
    estadoRevision: 'PENDIENTE_REVISION' | 'REVISADO' | 'DESCARTADO';
  } | null;
}

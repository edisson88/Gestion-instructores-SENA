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

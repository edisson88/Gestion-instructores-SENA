import type {
  AnalisisTransversalDetalleResponse,
  AsignacionItem,
  AuthUser,
  ConfirmacionImportacionFichasResponse,
  CoordinacionDashboardResponse,
  FichaAdminItem,
  FichaDisponibleInstructorItem,
  HistorialEstadisticaFichaResponse,
  InformeTransversalDetalleResponse,
  InformeVoceroDetalleResponse,
  JuicioDetalleResponse,
  MisFichasResponse,
  Periodo,
  PrevisualizacionFichasResponse,
  RegistrarFichaInstructorBody,
  RegistrarFichaInstructorResponse,
  RolAsignacion,
  RolCatalogoItem,
  RolSistema,
  SolicitudRegistroItem,
  TipoDocumento,
  TipoSoporteTransversalFicha,
  TipoSoporteVocero,
  UsuarioItem,
} from './types';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const TOKEN_KEY = 'sena_informes_token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
  else window.sessionStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const obj = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
    const rawMsg = obj?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join(' ')
      : typeof rawMsg === 'string'
        ? rawMsg
        : `Error HTTP ${res.status}`;
    const code = typeof obj?.code === 'string' ? obj.code : undefined;
    throw new ApiError(res.status, msg, code);
  }

  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; expiraEn: string; usuario: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),

  me: () => request<AuthUser>('/auth/me'),

  cambiarPassword: (passwordActual: string, passwordNueva: string) =>
    request<{ ok: boolean }>('/auth/cambiar-password', {
      method: 'POST',
      body: JSON.stringify({ passwordActual, passwordNueva }),
    }),

  listarPeriodos: () => request<Periodo[]>('/periodos'),

  misFichas: (periodoId?: string) =>
    request<MisFichasResponse>(`/instructor/mis-fichas${periodoId ? `?periodoId=${encodeURIComponent(periodoId)}` : ''}`),

  actualizarLineaBaseInstructor: (
    fichaId: string,
    periodoId: string,
    body: {
      matriculados: number | null;
      retirados: number | null;
      cancelados: number | null;
      enFormacion: number | null;
      enProcesoCancelacion: number | null;
      participando: number | null;
      fechaCorte: string | null;
      observacionRevision?: string | null;
    },
  ) =>
    request(`/instructor/fichas/${fichaId}/periodos/${periodoId}/linea-base`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  listarFichasDisponiblesInstructor: () =>
    request<FichaDisponibleInstructorItem[]>('/instructor/fichas-disponibles'),

  vincularFichaInstructor: (body: { periodoId: string; fichaId: string; rol: RolAsignacion }) =>
    request<RegistrarFichaInstructorResponse>('/instructor/fichas/vincular', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  registrarFichaInstructor: (body: RegistrarFichaInstructorBody) =>
    request<RegistrarFichaInstructorResponse>('/instructor/fichas', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  obtenerJuicios: (fichaId: string, periodoId: string) =>
    request<JuicioDetalleResponse>(`/fichas/${fichaId}/periodos/${periodoId}/juicios`),

  guardarJuicios: (
    fichaId: string,
    periodoId: string,
    body: {
      fechaCorte: string | null;
      cantidadEvaluados: number | null;
      cantidadJuiciosCompletos: number | null;
      cantidadJuiciosPendientes: number | null;
      observaciones: string | null;
      estado: 'BORRADOR' | 'ENVIADO';
      urlSoporte?: string | null;
      descripcionSoporte?: string | null;
    },
  ) =>
    request<JuicioDetalleResponse>(`/fichas/${fichaId}/periodos/${periodoId}/juicios`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  obtenerInformeVocero: (fichaId: string, periodoId: string) =>
    request<InformeVoceroDetalleResponse>(`/fichas/${fichaId}/periodos/${periodoId}/informe-vocero`),

  guardarInformeVocero: (
    fichaId: string,
    periodoId: string,
    body: {
      cantidadAprendices?: number | null;
      cantidadActivos?: number | null;
      observacionesGenerales?: string | null;
      estado: 'BORRADOR' | 'ENVIADO';
      analisis?: {
        fortalezas?: string | null;
        dificultades?: string | null;
        acciones?: string | null;
        analisisGeneral?: string | null;
      };
    },
  ) =>
    request<InformeVoceroDetalleResponse>(`/fichas/${fichaId}/periodos/${periodoId}/informe-vocero`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  agregarCancelacionVocero: (
    fichaId: string,
    periodoId: string,
    body: {
      tipoDocumentoAprendiz: TipoDocumento;
      numeroDocumentoAprendiz: string;
      nombreAprendiz: string;
      motivo: string;
      fechaReporte?: string | null;
      observaciones?: string | null;
    },
  ) =>
    request<InformeVoceroDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-vocero/cancelaciones`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  eliminarCancelacionVocero: (fichaId: string, periodoId: string, itemId: string) =>
    request<InformeVoceroDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-vocero/cancelaciones/${itemId}`,
      { method: 'DELETE' },
    ),

  agregarCondicionamientoVocero: (
    fichaId: string,
    periodoId: string,
    body: {
      tipoDocumentoAprendiz: TipoDocumento;
      numeroDocumentoAprendiz: string;
      nombreAprendiz: string;
      descripcion: string;
      fechaCondicionamiento?: string | null;
      observaciones?: string | null;
    },
  ) =>
    request<InformeVoceroDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-vocero/condicionamientos`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  eliminarCondicionamientoVocero: (fichaId: string, periodoId: string, itemId: string) =>
    request<InformeVoceroDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-vocero/condicionamientos/${itemId}`,
      { method: 'DELETE' },
    ),

  registrarSoporteVocero: (
    fichaId: string,
    periodoId: string,
    body: {
      tipoSoporte: TipoSoporteVocero;
      url: string;
      descripcion?: string | null;
    },
  ) =>
    request<InformeVoceroDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-vocero/soportes`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  obtenerInformeTransversal: (fichaId: string, periodoId: string, instructorId?: string) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal${
        instructorId ? `?instructorId=${encodeURIComponent(instructorId)}` : ''
      }`,
    ),

  guardarInformeTransversal: (
    fichaId: string,
    periodoId: string,
    body: {
      cantidadAprendices?: number | null;
      cantidadInscritos?: number | null;
      cantidadCertificados?: number | null;
      cantidadCancelados?: number | null;
      competencias?: string | null;
      observaciones?: string | null;
      estado: 'BORRADOR' | 'ENVIADO';
    },
  ) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  eliminarInformeTransversal: (
    fichaId: string,
    periodoId: string,
    informeId: string,
    instructorId?: string,
  ) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal/${informeId}${
        instructorId ? `?instructorId=${encodeURIComponent(instructorId)}` : ''
      }`,
      { method: 'DELETE' },
    ),

  agregarAprendizPendienteTransversal: (
    fichaId: string,
    periodoId: string,
    body: {
      tipoDocumentoAprendiz: TipoDocumento;
      numeroDocumentoAprendiz: string;
      nombreAprendiz: string;
      evidenciasPendientes: string;
      observaciones?: string | null;
    },
  ) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal/aprendices-pendientes`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  eliminarAprendizPendienteTransversal: (fichaId: string, periodoId: string, itemId: string) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal/aprendices-pendientes/${itemId}`,
      { method: 'DELETE' },
    ),

  registrarSoporteTransversal: (
    fichaId: string,
    periodoId: string,
    body: {
      tipoSoporte: TipoSoporteTransversalFicha;
      url: string;
      descripcion?: string | null;
    },
  ) =>
    request<InformeTransversalDetalleResponse>(
      `/fichas/${fichaId}/periodos/${periodoId}/informe-transversal/soportes`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  obtenerAnalisisTransversal: (periodoId: string, instructorId?: string) =>
    request<AnalisisTransversalDetalleResponse>(
      `/periodos/${periodoId}/analisis-transversal${
        instructorId ? `?instructorId=${encodeURIComponent(instructorId)}` : ''
      }`,
    ),

  guardarAnalisisTransversal: (
    periodoId: string,
    body: {
      analisisGeneral?: string | null;
      dificultades?: string | null;
      recomendaciones?: string | null;
      estado: 'BORRADOR' | 'ENVIADO';
    },
  ) =>
    request<AnalisisTransversalDetalleResponse>(`/periodos/${periodoId}/analisis-transversal`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  registrarSoporteAnalisisTransversal: (
    periodoId: string,
    body: { url: string; descripcion?: string | null },
  ) =>
    request<AnalisisTransversalDetalleResponse>(
      `/periodos/${periodoId}/analisis-transversal/soportes`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  dashboardCoordinacion: (periodoId?: string) =>
    request<CoordinacionDashboardResponse>(
      `/coordinacion/dashboard${periodoId ? `?periodoId=${encodeURIComponent(periodoId)}` : ''}`,
    ),

  historialEstadisticasFicha: (fichaId: string) =>
    request<HistorialEstadisticaFichaResponse>(
      `/coordinacion/fichas/${fichaId}/historial-estadisticas`,
    ),

  revisarSoporte: (soporteId: string, estado: 'VERIFICADO' | 'DEVUELTO', observacionRevision?: string) =>
    request(`/soportes/${soporteId}/revisar`, {
      method: 'PATCH',
      body: JSON.stringify({ estado, observacionRevision }),
    }),

  crearSolicitudRegistro: (body: {
    nombreCompleto: string;
    email: string;
    tipoDocumento: TipoDocumento;
    numeroDocumento: string;
    telefono?: string;
    areaFormacion?: string;
    fichasDeclaradas?: string;
    mensaje?: string;
  }) =>
    request<{ id: string; estado: string; aviso: string }>('/solicitudes-registro', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listarSolicitudes: (estado?: string) =>
    request<SolicitudRegistroItem[]>(
      `/solicitudes-registro${estado ? `?estado=${encodeURIComponent(estado)}` : ''}`,
    ),

  aprobarSolicitud: (id: string, passwordTemporal: string, observacionRevision?: string) =>
    request(`/solicitudes-registro/${id}/aprobar`, {
      method: 'POST',
      body: JSON.stringify({ passwordTemporal, observacionRevision }),
    }),

  rechazarSolicitud: (id: string, observacionRevision: string) =>
    request(`/solicitudes-registro/${id}/rechazar`, {
      method: 'POST',
      body: JSON.stringify({ observacionRevision }),
    }),

  // ---------------- Gestión (Admin / Coordinación) ----------------

  listarRoles: (ambito?: 'SISTEMA' | 'FICHA') =>
    request<RolCatalogoItem[]>(`/roles${ambito ? `?ambito=${ambito}` : ''}`),

  listarUsuarios: (params?: { rol?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.rol) qs.set('rol', params.rol);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<UsuarioItem[]>(`/usuarios${suffix}`);
  },

  crearUsuario: (body: {
    email: string;
    nombreCompleto: string;
    rolSistema: RolSistema;
    passwordTemporal: string;
    perfil?: {
      tipoDocumento: TipoDocumento;
      numeroDocumento: string;
      telefono?: string;
      areaFormacion?: string;
    };
  }) =>
    request<UsuarioItem>('/usuarios', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  actualizarUsuario: (
    id: string,
    body: { estado?: 'ACTIVO' | 'INACTIVO'; rolSistema?: RolSistema; nombreCompleto?: string },
  ) =>
    request<UsuarioItem>(`/usuarios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  asignarPasswordTemporal: (id: string, passwordTemporal: string) =>
    request<{ ok: boolean }>(`/usuarios/${id}/password-temporal`, {
      method: 'POST',
      body: JSON.stringify({ passwordTemporal }),
    }),

  crearPeriodo: (body: { codigo: string; nombre: string; fechaInicio: string; fechaFin: string }) =>
    request<Periodo>('/periodos', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  actualizarPeriodo: (id: string, estado: 'ABIERTO' | 'CERRADO') =>
    request<Periodo>(`/periodos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),

  listarFichas: (q?: string) =>
    request<FichaAdminItem[]>(`/fichas${q ? `?q=${encodeURIComponent(q)}` : ''}`),

  crearFicha: (body: {
    numero: string;
    programaFormacion: string;
    nivelFormacion?: string;
    jornada?: string;
    sede?: string;
  }) =>
    request<FichaAdminItem>('/fichas', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  actualizarFicha: (id: string, estado: 'ACTIVA' | 'INACTIVA') =>
    request<FichaAdminItem>(`/fichas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    }),

  listarAsignaciones: (params?: { periodoId?: string; fichaId?: string; usuarioId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.periodoId) qs.set('periodoId', params.periodoId);
    if (params?.fichaId) qs.set('fichaId', params.fichaId);
    if (params?.usuarioId) qs.set('usuarioId', params.usuarioId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<AsignacionItem[]>(`/asignaciones${suffix}`);
  },

  crearAsignacion: (body: {
    usuarioId: string;
    fichaId: string;
    periodoId: string;
    rol: RolAsignacion;
  }) =>
    request<AsignacionItem>('/asignaciones', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  actualizarAsignacion: (id: string, activa: boolean) =>
    request<AsignacionItem>(`/asignaciones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activa }),
    }),

  // ---------------- Importación inicial de fichas (línea base) ----------------

  previsualizarImportacionFichas: () =>
    request<PrevisualizacionFichasResponse>('/importacion-fichas/previsualizar'),

  confirmarImportacionFichas: (body: {
    periodoId?: string;
    crearAsignaciones?: boolean;
    correccionesProgramaNivel?: { numero: string; programaFormacion: string; nivelFormacion?: string }[];
    asignacionesManuales?: { numero: string; rol: 'VOCERO' | 'ETAPA_PRODUCTIVA'; usuarioId: string }[];
  }) =>
    request<ConfirmacionImportacionFichasResponse>('/importacion-fichas/confirmar', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  revisarLineaBase: (
    id: string,
    body: {
      estadoRevision: 'PENDIENTE_REVISION' | 'REVISADO' | 'DESCARTADO';
      observacionRevision?: string;
      actualizarFicha?: boolean;
      programaFormacion?: string;
      nivelFormacion?: string;
    },
  ) =>
    request(`/importacion-fichas/linea-base/${id}/revisar`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

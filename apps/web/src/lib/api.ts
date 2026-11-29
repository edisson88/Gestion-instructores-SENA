import type {
  AuthUser,
  CoordinacionDashboardResponse,
  JuicioDetalleResponse,
  MisFichasResponse,
  Periodo,
  SolicitudRegistroItem,
  TipoDocumento,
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

  dashboardCoordinacion: (periodoId?: string) =>
    request<CoordinacionDashboardResponse>(
      `/coordinacion/dashboard${periodoId ? `?periodoId=${encodeURIComponent(periodoId)}` : ''}`,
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
};

// Cliente HTTP del backend. Las rutas son relativas a /api; en dev el proxy de
// Vite (vite.config.ts) las reenvía a http://localhost:8787/api.
//
// La sesión viaja en una cookie httpOnly que setea el backend, así que cada
// request va con `credentials: 'include'` y no manejamos tokens en JS.
const BASE = '/api';

// El cliente dispara este evento ante un 401 para volver al login.
export const UNAUTHORIZED_EVENT = 'recallyah:unauthorized';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  // Si es true, un 401 NO dispara el evento de logout (útil para /auth/me).
  silent401?: boolean;
}

function messageOf(data: unknown): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const m = (data as { message: unknown }).message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string') return m;
  }
  return 'Error de red';
}

export async function apiFetch<T>(path: string, options: Options = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    method: options.method ?? 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401) {
    if (!options.silent401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(401, 'No autorizado');
  }

  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, messageOf(data));
  return data as T;
}

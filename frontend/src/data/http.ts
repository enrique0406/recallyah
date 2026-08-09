// Cliente HTTP del backend. La sesión viaja en una cookie httpOnly que setea el
// backend, así que cada request va con `credentials: 'include'`.
//
// Base del API, en orden de prioridad:
//   1) VITE_API_URL (si se define al construir).
//   2) localhost/127.0.0.1 → '/api' (proxy de Vite, mismo origen, sin CORS).
//   3) Cualquier otro host (IP de la LAN) → http://<host>:8787/api, es decir el
//      backend del MISMO equipo. Así funciona desde un dispositivo externo en la
//      misma red (antes '/api' fijo solo servía en localhost).
function resolveBase(): string {
  const fromEnv = (import.meta.env as Record<string, string | undefined>).VITE_API_URL;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return `${protocol}//${hostname}:8787/api`;
    }
  }
  return '/api';
}

const BASE = resolveBase();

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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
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

  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;

  if (res.status === 401) {
    if (!options.silent401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(401, messageOf(data));
  }

  if (!res.ok) throw new ApiError(res.status, messageOf(data));
  return data as T;
}

import { IS_NATIVE, getAuthToken } from './native';

const ENV = import.meta.env as Record<string, string | undefined>;
const WAITLIST_ONLY = ENV.VITE_WAITLIST_ONLY === 'true';

// NestJS público. En el deploy waitlist de Vercel, /api relativo solo tiene
// whitelist; los enlaces de correo (reset / verify) pegan al Nest.
const DEFAULT_BACKEND_URL = 'https://api.recallyah.com/api';

// Cliente HTTP del backend.
//   - WEB: la sesión viaja en una cookie httpOnly del backend (`credentials: 'include'`).
//   - MÓVIL (Capacitor): la cookie no viaja cross-origin desde el WebView, así que
//     se usa `Authorization: Bearer <token>` (ver native.ts). El build móvil DEBE
//     definir VITE_API_URL con el backend público (ver CAPACITOR.md).
//
// Base del API, en orden de prioridad:
//   1) VITE_WAITLIST_ONLY: /auth/* → VITE_BACKEND_URL (o api.recallyah.com);
//      el resto → '/api' (funciones serverless del mismo origen).
//   2) VITE_API_URL (si se define al construir).
//   3) localhost/127.0.0.1 → '/api' (proxy de Vite, mismo origen, sin CORS).
//   4) Cualquier otro host (IP de la LAN) → http://<host>:8787/api, es decir el
//      backend del MISMO equipo. Así funciona desde un dispositivo externo en la
//      misma red (antes '/api' fijo solo servía en localhost).
function resolveBase(path: string): string {
  if (WAITLIST_ONLY) {
    // Reset / verify (y forgot) viven en Nest; whitelist sigue en Vercel.
    if (path.startsWith('/auth/')) {
      const fromEnv = ENV.VITE_BACKEND_URL?.trim();
      return (fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_BACKEND_URL).replace(
        /\/+$/,
        '',
      );
    }
    return '/api';
  }
  const fromEnv = ENV.VITE_API_URL;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim().replace(/\/+$/, '');
  // En nativo el origen es https://localhost (WebView): sin VITE_API_URL no hay
  // a dónde pegarle. Avisamos fuerte en vez de fallar en silencio.
  if (IS_NATIVE) {
    console.error(
      '[recallyah] Falta VITE_API_URL: el build móvil necesita el backend público absoluto.',
    );
  }
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return `${protocol}//${hostname}:8787/api`;
    }
  }
  return '/api';
}

// El cliente dispara este evento ante un 401 para volver al login.
export const UNAUTHORIZED_EVENT = 'recallyah:unauthorized';

export class ApiError extends Error {
  readonly status: number;
  /** `code` del cuerpo { code, message } del backend, si vino. Para ramificar la
   *  UI sin leer el texto (ej. insufficient vs already-owned en la tienda). */
  readonly code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function codeOf(data: unknown): string | undefined {
  if (data && typeof data === 'object' && 'code' in data) {
    const c = (data as { code: unknown }).code;
    if (typeof c === 'string') return c;
  }
  return undefined;
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  // Si es true, un 401 NO dispara el evento de logout (útil para /auth/me).
  silent401?: boolean;
  // Token de Cloudflare Turnstile (CAPTCHA). Si se pasa, viaja en el header
  // `cf-turnstile-response` para que el backend lo verifique.
  turnstileToken?: string;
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
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  // Solo en móvil: pide al backend el token en el body (login/register/google) y
  // adjunta el Bearer si ya hay sesión. En web estas líneas no corren (IS_NATIVE
  // es false) y todo sigue por cookie.
  if (IS_NATIVE) {
    headers['X-Auth-Mode'] = 'token';
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (options.turnstileToken) headers['cf-turnstile-response'] = options.turnstileToken;
  const res = await fetch(resolveBase(path) + path, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401) {
    if (!options.silent401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(401, 'No autorizado');
  }

  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, messageOf(data), codeOf(data));
  return data as T;
}

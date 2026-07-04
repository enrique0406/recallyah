// Cloudflare Turnstile (CAPTCHA invisible) en el frontend.
//
// Se activa SOLO si VITE_TURNSTILE_SITE_KEY está definida al construir. Sin ella,
// TURNSTILE_ENABLED = false y todo es no-op: ni se carga el script ni se pide
// token (dev y estado pre-deploy funcionan sin keys).
//
// El token resultante se manda al backend en el header `cf-turnstile-response`
// (ver apiFetch), donde el TurnstileGuard lo verifica contra Cloudflare.

const SITE_KEY =
  (import.meta.env as Record<string, string | undefined>).VITE_TURNSTILE_SITE_KEY?.trim() ?? '';

export const TURNSTILE_SITE_KEY = SITE_KEY;
export const TURNSTILE_ENABLED = SITE_KEY.length > 0;

// API global que inyecta el script de Cloudflare en window.turnstile.
export interface TurnstileApi {
  render(
    el: HTMLElement,
    opts: {
      sitekey: string;
      theme?: 'auto' | 'light' | 'dark';
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    },
  ): string;
  reset(widgetId?: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptPromise: Promise<void> | null = null;

// Carga el script de Turnstile una sola vez (idempotente). Resuelve cuando
// window.turnstile está disponible.
export function loadTurnstile(): Promise<void> {
  if (!TURNSTILE_ENABLED) return Promise.reject(new Error('Turnstile deshabilitado'));
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null; // permite reintentar en un montaje posterior
      reject(new Error('No se pudo cargar Turnstile'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  TURNSTILE_ENABLED,
  TURNSTILE_SITE_KEY,
  loadTurnstile,
} from '@/data/turnstile';

export interface TurnstileHandle {
  // Token vigente ('' si aún no resuelto o si Turnstile está apagado).
  token: string;
  // JSX a renderizar dentro del formulario (null si apagado/inactivo).
  widget: React.ReactNode;
  // Reinicia el widget: pide un token nuevo. Llamar tras un submit fallido, ya
  // que cada token de Turnstile es de un solo uso.
  reset: () => void;
  // true si hay que exigir token antes de enviar (Turnstile activo).
  required: boolean;
}

// Hook para integrar Turnstile en un formulario. Cuando `active` es true y
// Turnstile está habilitado (hay site key), renderiza el widget y captura el
// token. Cuando está apagado, es un no-op transparente: required=false, token=''.
//
// `active` permite montar el widget solo cuando corresponde (p. ej. en el modo
// "signup" de una pantalla compartida con "login").
export function useTurnstile(active = true): TurnstileHandle {
  const [token, setToken] = useState('');
  const ref = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);

  const on = TURNSTILE_ENABLED && active;

  useEffect(() => {
    if (!on) return;
    let cancelled = false;

    loadTurnstile()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'auto',
          callback: (t: string) => setToken(t),
          'expired-callback': () => setToken(''),
          'error-callback': () => setToken(''),
        });
      })
      .catch(() => {
        /* si no carga, el submit exigirá token y mostrará el error de reintento */
      });

    return () => {
      cancelled = true;
      setToken('');
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* noop */
        }
      }
      widgetId.current = null;
    };
  }, [on]);

  const reset = useCallback(() => {
    setToken('');
    if (widgetId.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetId.current);
      } catch {
        /* noop */
      }
    }
  }, []);

  return {
    token: on ? token : '',
    widget: on ? <div ref={ref} className="turnstile-widget" style={{ marginTop: '0.75rem' }} /> : null,
    reset,
    required: on,
  };
}

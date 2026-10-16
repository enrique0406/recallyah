import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { CheckCircle2, XCircle, Info, AlertTriangle, X } from 'lucide-react';
import { TOAST_EVENT, type ToastKind } from '@/shared/ui/toast';
import i18n from '@/i18n/appI18n';

// Renderer de toasts (portado de ToastHost de Recallyah 1). Escucha el evento
// global y muestra hasta 4 arriba-centro. El color por tipo usa tokens del tema
// (--done/--danger/--accent/--flame) → se adapta solo a claro/oscuro, sin
// necesidad de useIsDark. Fondo/borde/texto también con tokens.
const TYPES: Record<ToastKind, { accent: string; Icon: typeof CheckCircle2 }> = {
  success: { accent: 'var(--done)', Icon: CheckCircle2 },
  error: { accent: 'var(--danger)', Icon: XCircle },
  info: { accent: 'var(--accent-text)', Icon: Info },
  warning: { accent: 'var(--flame)', Icon: AlertTriangle },
};

const DEFAULT_DURATION = 3400;
const EXIT_MS = 280;

interface ToastItem {
  id: number;
  message: string;
  type: ToastKind;
  leaving: boolean;
}

let idCounter = 0;

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    timers.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      delete timers.current[id];
    }, EXIT_MS);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail ?? {};
      const message: string = detail.message;
      if (!message) return;
      const type: ToastKind = TYPES[detail.type as ToastKind] ? detail.type : 'success';
      const duration = Number(detail.duration) > 0 ? Number(detail.duration) : DEFAULT_DURATION;
      const id = ++idCounter;
      setToasts((prev) => [...prev, { id, message, type, leaving: false }].slice(-4));
      timers.current[id] = setTimeout(() => remove(id), duration);
    };
    window.addEventListener(TOAST_EVENT, handler);
    const t = timers.current;
    return () => {
      window.removeEventListener(TOAST_EVENT, handler);
      Object.values(t).forEach(clearTimeout);
    };
  }, [remove]);

  if (toasts.length === 0) return null;

  return (
    <div className="rc-toast-host" role="region" aria-live="polite">
      {toasts.map((t) => {
        const { accent, Icon } = TYPES[t.type];
        return (
          <div
            key={t.id}
            className={`rc-toast${t.leaving ? ' rc-toast--leaving' : ''}`}
            style={{ ['--rc-accent']: accent } as CSSProperties}
            role="status"
          >
            <span className="rc-toast__icon">
              <Icon size={19} strokeWidth={2.2} />
            </span>
            <span className="rc-toast__msg">{t.message}</span>
            <button
              type="button"
              className="rc-toast__close"
              onClick={() => remove(t.id)}
              aria-label={i18n.t('common.cerrar')}
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

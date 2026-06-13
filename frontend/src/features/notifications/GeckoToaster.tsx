import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import GeckoToast from './GeckoToast';
import { useGeckoToasts } from './store';
import { markNotificationOpened } from './api';
import './gecko-toast.css';

// Capa global del gecko: renderiza la cola. Los toasts NO se auto-cierran: se
// quedan hasta que el usuario los toca o hace switch de pantalla (en móvil).
// Se monta una vez en App. El toque (open) marca la notificación como abierta
// en el backend para medir CTR. EXIT_MS = duración de la animación de salida.
const EXIT_MS = 400;

export default function GeckoToaster() {
  const toasts = useGeckoToasts((s) => s.toasts);
  const beginLeave = useGeckoToasts((s) => s.beginLeave);
  const remove = useGeckoToasts((s) => s.remove);
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const { pathname } = useLocation();
  const firstPath = useRef(true);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  // En móvil, al cambiar de pantalla (switch de tab/ruta) los toasts visibles se
  // descartan: no deben quedar flotando sobre la pantalla nueva. En escritorio
  // (arriba-derecha, menos intrusivos) se quedan.
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    if (!isMobile) return;
    for (const t of useGeckoToasts.getState().toasts) dismiss(t.id, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  function dismiss(id: number, opened: boolean) {
    clearTimeout(timers.current[id]);
    const toast = useGeckoToasts.getState().toasts.find((x) => x.id === id);
    if (toast?.leaving) return; // ya está saliendo: no re-disparar
    if (opened && toast?.eventId) void markNotificationOpened(toast.eventId);
    beginLeave(id);
    timers.current[id] = setTimeout(() => remove(id), EXIT_MS);
  }

  if (toasts.length === 0) return null;

  return (
    <div className="gecko-toast-host" role="region" aria-live="polite">
      {toasts.map((t) => (
        <GeckoToast
          key={t.id}
          messenger={t.messenger}
          title={t.title}
          body={t.body}
          tag={t.tag}
          corner={t.corner}
          delay={t.delay}
          sound={t.sound}
          leaving={t.leaving}
          onDismiss={() => dismiss(t.id, true)}
        />
      ))}
    </div>
  );
}

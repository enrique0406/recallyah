// Sistema global de notificaciones (toasts) — portado de Recallyah 1.
// API por EVENTOS del DOM: cualquier módulo dispara una notificación con
// notify(...) sin acoplarse a React ni a un store. El <Toaster /> (montado una
// vez en App) las escucha y renderiza arriba-centro.

export const TOAST_EVENT = 'recallyah:toast';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

interface NotifyOptions {
  duration?: number;
}

export function notify(message: string, type: ToastKind = 'success', options: NotifyOptions = {}): void {
  if (typeof window === 'undefined' || !message) return;
  try {
    window.dispatchEvent(
      new CustomEvent(TOAST_EVENT, {
        detail: { message, type, duration: options.duration },
      }),
    );
  } catch {
    // nunca debe romper la UI
  }
}

export const notifySuccess = (message: string, options?: NotifyOptions) =>
  notify(message, 'success', options);
export const notifyError = (message: string, options?: NotifyOptions) =>
  notify(message, 'error', options);
export const notifyInfo = (message: string, options?: NotifyOptions) =>
  notify(message, 'info', options);
export const notifyWarning = (message: string, options?: NotifyOptions) =>
  notify(message, 'warning', options);

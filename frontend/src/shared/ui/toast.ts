import { create } from 'zustand';

// Sistema de avisos (toasts) liviano. Se usa, sobre todo, para no fallar en
// silencio cuando una mutación no llega al servidor.
export type ToastKind = 'error' | 'info' | 'success';

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
}

interface ToastState {
  toasts: Toast[];
  push: (kind: ToastKind, message: string) => void;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push: (kind, message) => {
    const id = crypto.randomUUID();
    // Evita spamear el MISMO mensaje si se repite seguido.
    set((s) =>
      s.toasts.some((t) => t.message === message)
        ? s
        : { toasts: [...s.toasts, { id, kind, message }] },
    );
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 5000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Helper imperativo (para usar fuera de componentes, ej. el store de datos).
export const toast = {
  error: (m: string) => useToasts.getState().push('error', m),
  info: (m: string) => useToasts.getState().push('info', m),
  success: (m: string) => useToasts.getState().push('success', m),
};

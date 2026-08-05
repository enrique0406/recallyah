import { create } from "zustand";

// Clave del "ya lo vio" (SecureStore) — la escribe WidgetTutorialModal al
// cerrarse, sea porque lo completó, lo saltó, o lo reabrió desde Ajustes.
// Mismo lugar para el trigger automático y la fila manual: una sola fuente de
// verdad, nada de duplicar la clave en dos archivos.
export const WIDGET_TUTORIAL_SEEN_KEY = "recallyah.widget-tutorial-seen";

interface WidgetTutorialState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

// Store desacoplado de React (mismo patrón que useProModal en features/config/pro.ts):
// tanto el trigger automático (a los 5 días de uso) como la fila de Ajustes
// abren el MISMO tutorial sin conocerse entre sí.
export const useWidgetTutorial = create<WidgetTutorialState>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/** Abre el tutorial del widget desde cualquier lado (Ajustes, el trigger automático). */
export function showWidgetTutorial(): void {
  useWidgetTutorial.getState().show();
}

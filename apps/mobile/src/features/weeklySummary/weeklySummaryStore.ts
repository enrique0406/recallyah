import { create } from "zustand";

// Clave del "ya lo vio" (SecureStore): guarda el day-key del LUNES de la
// semana ya mostrada, no un booleano. La semana siguiente tiene otro lunes,
// así que "ya visto" se resetea solo — sin lógica de expiración aparte.
export const WEEKLY_SUMMARY_SEEN_KEY = "recallyah.weekly-summary-seen-week";

interface WeeklySummaryState {
  open: boolean;
  /** Day-key del lunes de la semana que se muestra (null mientras cerrado). */
  weekStart: string | null;
  show: (weekStart: string) => void;
  hide: () => void;
}

// Mismo patrón que useWidgetTutorial: store desacoplado de React, así el
// trigger automático puede abrir el modal sin conocerlo.
export const useWeeklySummary = create<WeeklySummaryState>((set) => ({
  open: false,
  weekStart: null,
  show: (weekStart) => set({ open: true, weekStart }),
  hide: () => set({ open: false }),
}));

export function showWeeklySummary(weekStart: string): void {
  useWeeklySummary.getState().show(weekStart);
}

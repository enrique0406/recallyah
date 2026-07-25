import { create } from "zustand";

// Confeti de celebración al COMPLETAR un hábito/rutina. Mismo patrón que
// `coins/coinFlight.ts`: el store solo lleva las ráfagas activas y el render +
// la animación viven en <ConfettiLayer/>. Disparable desde cualquier módulo
// (no-React friendly) vía `celebrate()`.

export interface Punto {
  x: number;
  y: number;
}

export interface Rafaga {
  id: number;
  /** Punto de origen; null = la capa usa su default (centro-arriba). */
  origen: Punto | null;
  piezas: number;
}

/** Duración de una ráfaga completa (para autolimpieza). */
export const CONFETTI_MS = 1500;

// Suficientes para que se sienta festivo sin cargar la escena.
const PIEZAS = 26;

interface ConfettiState {
  rafagas: Rafaga[];
  lanzar: (origen?: Punto | null) => void;
  quitar: (id: number) => void;
}

let idCounter = 0;

export const useConfetti = create<ConfettiState>((set, get) => ({
  rafagas: [],

  lanzar: (origen = null) => {
    const id = ++idCounter;
    set((s) => ({ rafagas: [...s.rafagas, { id, origen, piezas: PIEZAS }] }));
    // La capa no se desmonta sola: sin esto las ráfagas se acumularían.
    setTimeout(() => get().quitar(id), CONFETTI_MS + 200);
  },

  quitar: (id) => set((s) => ({ rafagas: s.rafagas.filter((r) => r.id !== id) })),
}));

/** Entrada pública desde cualquier parte. Sin origen: estalla en el centro. */
export function celebrate(origen?: Punto | null): void {
  useConfetti.getState().lanzar(origen);
}

import { create } from 'zustand';

// Confeti de celebración al COMPLETAR un hábito/rutina (gemelo del de la app).
// El store lleva las ráfagas activas (con sus trayectorias ya sorteadas, fuera
// del render); el dibujo vive en <ConfettiLayer/>. Disparable desde cualquier
// módulo vía `celebrate()`.

export interface Pieza {
  dx: number;
  dy: number;
  rot: number;
  color: string;
  w: number;
  h: number;
  delay: number;
}

export interface Rafaga {
  id: number;
  piezas: Pieza[];
}

/** Duración de una ráfaga completa (para autolimpieza). */
export const CONFETTI_MS = 1500;

// Suficientes para que se sienta festivo sin cargar la escena (igual que la app).
const PIEZAS = 26;
const COLORES = ['#22c55e', '#f59e42', '#5b5bd6', '#ef5a78', '#14b8a6', '#facc15'];

function sortear(): Pieza[] {
  return Array.from({ length: PIEZAS }, (_, i) => {
    const ang = (Math.PI * 2 * i) / PIEZAS + Math.random() * 0.4;
    const dist = 120 + Math.random() * 140;
    return {
      dx: Math.cos(ang) * dist,
      dy: Math.sin(ang) * dist * 0.7 - 60,
      rot: Math.random() * 720 - 360,
      color: COLORES[i % COLORES.length],
      w: 6 + Math.random() * 5,
      h: 9 + Math.random() * 7,
      delay: Math.random() * 80,
    };
  });
}

interface ConfettiState {
  rafagas: Rafaga[];
  lanzar: () => void;
  quitar: (id: number) => void;
}

let idCounter = 0;

export const useConfetti = create<ConfettiState>((set, get) => ({
  rafagas: [],
  lanzar: () => {
    const id = ++idCounter;
    set((s) => ({ rafagas: [...s.rafagas, { id, piezas: sortear() }] }));
    window.setTimeout(() => get().quitar(id), CONFETTI_MS + 200);
  },
  quitar: (id) => set((s) => ({ rafagas: s.rafagas.filter((r) => r.id !== id) })),
}));

export function celebrate(): void {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  useConfetti.getState().lanzar();
}

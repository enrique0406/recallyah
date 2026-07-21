import { create } from "zustand";

// Monedas que VUELAN de la tarjeta del día al HUD.
//
// Gemelo conceptual de `recallyah/frontend/src/features/coins/coinFlight.ts`,
// pero la implementación no se parece y no puede parecerse: en la web se crean
// nodos en el <body> y los anima la Web Animations API; en RN no hay <body> ni
// WAAPI, así que hace falta una CAPA montada en el árbol y reanimated.
//
// El store solo lleva coordenadas y una lista de vuelos activos. El render y la
// animación viven en <CoinFlightLayer/>. Es zustand y no react-query porque esto
// es estado de UI puro, y sigue el patrón que ya usa `notifications/store.ts`:
// disparable desde cualquier módulo, sin pasar props por medio árbol.

export type Currency = "geckcoin" | "gcoin";

export interface Punto {
  x: number;
  y: number;
}

export interface Vuelo {
  id: number;
  currency: Currency;
  origen: Punto;
  destino: Punto;
  /** Cuántas monedas dibuja este vuelo. */
  total: number;
}

/** Duración del viaje de UNA moneda. */
export const VUELO_MS = 620;
/** Separación entre monedas: lo que las vuelve un chorro y no un bloque. */
export const STAGGER_MS = 45;

/** Cuándo aterriza la primera: con esto se sincronizan contador y sonido. */
export const ATERRIZAJE_MS = Math.round(VUELO_MS * 0.94);

// Ni una moneda por unidad (cobrar 300 no puede escupir 300 sprites) ni siempre
// las mismas: un puñado que crece con el premio y se planta en 12.
export function monedasPara(cantidad: number): number {
  return Math.min(12, Math.max(5, Math.round(cantidad / 2)));
}

/** Cuánto dura la tanda completa, para saber cuándo limpiar. */
export function duracionTotal(total: number): number {
  return VUELO_MS + total * STAGGER_MS;
}

interface CoinFlightState {
  vuelos: Vuelo[];
  /** Dónde está cada cápsula del HUD, en coordenadas de pantalla. */
  destinos: Partial<Record<Currency, Punto>>;
  setDestino: (c: Currency, p: Punto | null) => void;
  lanzar: (currency: Currency, origen: Punto, cantidad: number) => void;
  quitar: (id: number) => void;
}

let idCounter = 0;

export const useCoinFlight = create<CoinFlightState>((set, get) => ({
  vuelos: [],
  destinos: {},

  setDestino: (c, p) =>
    set((s) => {
      const destinos = { ...s.destinos };
      if (p) destinos[c] = p;
      else delete destinos[c];
      return { destinos };
    }),

  lanzar: (currency, origen, cantidad) => {
    const destino = get().destinos[currency];
    // Sin HUD montado no hay a dónde volar. No es un error: puede pasar si la
    // tarjeta aparece en una pantalla sin shell.
    if (!destino) return;

    const id = ++idCounter;
    const total = monedasPara(cantidad);
    set((s) => ({ vuelos: [...s.vuelos, { id, currency, origen, destino, total }] }));

    // Autolimpieza: la capa no se desmonta sola y sin esto los vuelos se
    // acumularían en el store para siempre.
    setTimeout(() => get().quitar(id), duracionTotal(total) + 120);
  },

  quitar: (id) => set((s) => ({ vuelos: s.vuelos.filter((v) => v.id !== id) })),
}));

/** Entrada pública desde cualquier parte (no-React friendly). */
export function flyCoins(currency: Currency, origen: Punto, cantidad: number): void {
  useCoinFlight.getState().lanzar(currency, origen, cantidad);
}

export function registerCoinTarget(c: Currency, p: Punto | null): void {
  useCoinFlight.getState().setDestino(c, p);
}

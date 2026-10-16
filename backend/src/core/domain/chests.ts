// Cofres (spec Parte 8 + decisiones de Oscar del 15 oct 2026).
//
// Se ganan: 1 cofre cada 3 RUTINAS completadas (desde XP_START_DAY). Cuál sale
// morado: el PRIMER cofre de todos es morado (Oscar, 15 oct); después sigue el
// ciclo "5 + 1 hasta 10" y se repite: 5 cofres después (6), luego 6 (12), 7 (19),
// 8 (27), 9 (36), 10 (46) y vuelve a empezar desde 5 (51, 57, …). Contador en
// cofres, no en rutinas.
//
// El premio lo SORTEA EL SERVIDOR con estos pesos (centésimas de %). El morado
// suma el fondo con 8 % como los gcoins (Oscar): los pesos originales quedan
// igual y se reparte sobre 108 → todos bajan en la misma proporción (100 % total).

export type ChestKind = 'comun' | 'morado';

export type Prize =
  | { type: 'geckcoin'; amount: number }
  | { type: 'gcoin'; amount: number }
  | { type: 'xp'; amount: number }
  | { type: 'item'; kind: InventoryKind; amount: number }
  | { type: 'fondo'; fondoId?: string };

export type InventoryKind =
  | 'pocion_1_1'
  | 'pocion_1_5'
  | 'pocion_2'
  | 'pocion_3'
  | 'protector'
  | 'cupo_event'
  | 'cupo_routine'
  | 'cupo_habit'
  | 'ia_extra';

type Weighted = { w: number; prize: Prize };

export const CHEST_TABLE: Readonly<Record<ChestKind, readonly Weighted[]>> = {
  comun: [
    { w: 2500, prize: { type: 'geckcoin', amount: 15 } },
    { w: 2000, prize: { type: 'geckcoin', amount: 30 } },
    { w: 1200, prize: { type: 'geckcoin', amount: 60 } },
    { w: 1000, prize: { type: 'geckcoin', amount: 100 } },
    { w: 800, prize: { type: 'xp', amount: 50 } },
    { w: 800, prize: { type: 'item', kind: 'pocion_1_1', amount: 1 } },
    { w: 700, prize: { type: 'item', kind: 'pocion_2', amount: 1 } },
    { w: 600, prize: { type: 'item', kind: 'pocion_3', amount: 1 } },
    { w: 125, prize: { type: 'item', kind: 'ia_extra', amount: 1 } },
    { w: 100, prize: { type: 'item', kind: 'ia_extra', amount: 2 } },
    { w: 75, prize: { type: 'item', kind: 'cupo_event', amount: 1 } },
    { w: 50, prize: { type: 'item', kind: 'cupo_routine', amount: 1 } },
    { w: 50, prize: { type: 'item', kind: 'cupo_habit', amount: 1 } },
  ],
  morado: [
    { w: 2500, prize: { type: 'geckcoin', amount: 50 } },
    { w: 2000, prize: { type: 'geckcoin', amount: 100 } },
    { w: 1200, prize: { type: 'geckcoin', amount: 150 } },
    { w: 1000, prize: { type: 'gcoin', amount: 5 } },
    { w: 800, prize: { type: 'gcoin', amount: 10 } },
    { w: 800, prize: { type: 'gcoin', amount: 20 } },
    { w: 800, prize: { type: 'fondo' } },
    { w: 700, prize: { type: 'xp', amount: 100 } },
    { w: 600, prize: { type: 'item', kind: 'pocion_2', amount: 1 } },
    { w: 125, prize: { type: 'item', kind: 'pocion_3', amount: 1 } },
    { w: 100, prize: { type: 'item', kind: 'protector', amount: 1 } },
    { w: 75, prize: { type: 'item', kind: 'cupo_event', amount: 1 } },
    { w: 50, prize: { type: 'item', kind: 'cupo_habit', amount: 1 } },
    { w: 50, prize: { type: 'item', kind: 'cupo_routine', amount: 1 } },
  ],
};

/** Total de pesos de un cofre (10 000 el común, 10 800 el morado). */
export function tableTotal(kind: ChestKind): number {
  return CHEST_TABLE[kind].reduce((a, x) => a + x.w, 0);
}

/** Elige el premio con un entero al azar en [0, total). */
export function pickPrize(kind: ChestKind, roll: number): Prize {
  let acc = 0;
  for (const x of CHEST_TABLE[kind]) {
    acc += x.w;
    if (roll < acc) return x.prize;
  }
  return CHEST_TABLE[kind][0].prize;
}

/** Rutinas completadas por cofre. */
export const ROUTINES_PER_CHEST = 3;

// Posiciones del morado dentro de cada ciclo de 45 cofres (5+6+7+8+9+10).
const CYCLE = 45;
const MORADO_POS = new Set([5, 11, 18, 26, 35, 0]);

/** ¿El cofre número n (1, 2, 3…) es morado? */
export function isMoradoChest(n: number): boolean {
  if (n === 1) return true;
  const m = n - 1; // el ciclo arranca después del primero
  return m > 0 && MORADO_POS.has(m % CYCLE);
}

/** Cuántos cofres faltan (desde el n-ésimo ya ganado) para el próximo morado. */
export function chestsUntilMorado(earned: number): number {
  for (let k = 1; k <= CYCLE; k++) if (isMoradoChest(earned + k)) return k;
  return CYCLE;
}

/** Fondos que se pueden ganar en cofres (ids del cliente; el crema es gratis). */
export const CHEST_FONDOS = ['bosque', 'castillo', 'pagoda', 'volcan', 'playa', 'nevado'] as const;
/** Si ya tiene todos los fondos, el premio "fondo" se cambia por geckoins. */
export const FONDO_FALLBACK_GECKCOIN = 150;

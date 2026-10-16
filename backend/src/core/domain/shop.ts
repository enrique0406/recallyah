// Tienda de consumibles (spec Parte 10 + decisiones de Oscar del 15 oct 2026).
// A diferencia de las paletas (tag-catalog, se compran UNA vez), estos se compran
// las veces que se quiera y van al inventario. Se pueden pagar en geckoins O en
// gcoins: los dos precios los pone el servidor, el cliente solo elige la moneda.

export type ConsumableKind = 'protector' | 'pocion_1_1' | 'pocion_1_5' | 'pocion_2';

export const CONSUMABLES: Readonly<Record<ConsumableKind, { geckcoin: number; gcoin: number }>> = {
  protector: { geckcoin: 150, gcoin: 75 },
  pocion_1_1: { geckcoin: 150, gcoin: 75 },
  pocion_1_5: { geckcoin: 200, gcoin: 100 },
  pocion_2: { geckcoin: 220, gcoin: 110 },
};

export function isConsumable(kind: string): kind is ConsumableKind {
  return Object.prototype.hasOwnProperty.call(CONSUMABLES, kind);
}

/** Multiplicador de cada poción (la ×3 solo sale en cofres). */
export const POTION_MULTIPLIER: Readonly<Record<string, number>> = {
  pocion_1_1: 1.1,
  pocion_1_5: 1.5,
  pocion_2: 2,
  pocion_3: 3,
};

/** Duración de una poción activa (Oscar: 8 horas). */
export const BOOST_HOURS = 8;

/** XP extra que suma una poción sobre el XP base de un completado. */
export function boostExtra(baseXp: number, multiplier: number): number {
  return Math.max(0, Math.round(baseXp * (multiplier - 1)));
}

/** Fondos a la venta: mismo precio que los personajes (Oscar, 15 oct). El crema es gratis. */
export { GECKO_PRICES as FONDO_PRICES } from './geckos-catalog';

/** Cofres a la venta (Oscar, 15 oct). */
export const CHEST_PRICES = {
  comun: { geckcoin: 80, gcoin: 40 },
  morado: { geckcoin: 180, gcoin: 90 },
} as const;

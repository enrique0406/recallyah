// Catálogo de DIVISAS — packs de compra de gcoin (IAP) y packs de cambio
// gcoin → geckcoin. En CÓDIGO, no en DB, por la misma razón que tag-catalog.ts:
// cambiar un precio no debe ser una migración, y el servidor manda el precio/monto
// (el cliente solo elige QUÉ pack). Solo el estado/ledger vive en la base.
//
// La conversión es de UNA SOLA VÍA (gcoin → geckcoin); no hay packs al revés y no
// deben agregarse — ver la nota en coins.ts.

import { GCOIN_TO_GECKCOIN } from './coins';

export type DivisaTier = 'monton' | 'bolsa' | 'cofre';

// --- Packs de gcoin por plata real (IAP consumible, validado por recibo) ---
//
// `productId` es el id del producto en la tienda (App Store / Play / RevenueCat):
// el PRECIO en plata lo pone la store, no nosotros. Acá solo definimos cuánta
// gcoin entrega cada uno. `priceHint` es SOLO display de referencia.
export interface IapGcoinPack {
  /** id interno del pack, ej. 'gcoin.monton'. */
  id: string;
  /** id del producto en la store / RevenueCat (la store fija el precio real). */
  productId: string;
  /** gcoin que acredita el pack. */
  gcoin: number;
  tier: DivisaTier;
  /** Precio de referencia para mostrar; NO es la fuente de verdad del cobro. */
  priceHint: string;
  /** Bono sobre la base lineal, para el badge "+10%". */
  bonusPct?: number;
  /** Marca el pack "más popular". */
  popular?: boolean;
}

export const IAP_GCOIN_PACKS: readonly IapGcoinPack[] = [
  { id: 'gcoin.monton', productId: 'com.recallyah.gcoins.100', gcoin: 100, tier: 'monton', priceHint: '$0.99' },
  { id: 'gcoin.bolsa', productId: 'com.recallyah.gcoins.330', gcoin: 330, tier: 'bolsa', priceHint: '$2.99', bonusPct: 10, popular: true },
  { id: 'gcoin.cofre', productId: 'com.recallyah.gcoins.600', gcoin: 600, tier: 'cofre', priceHint: '$4.99', bonusPct: 20 },
] as const;

export function iapGcoinPack(id: string): IapGcoinPack | undefined {
  return IAP_GCOIN_PACKS.find((p) => p.id === id);
}

export function iapGcoinPackByProduct(productId: string): IapGcoinPack | undefined {
  return IAP_GCOIN_PACKS.find((p) => p.productId === productId);
}

// --- Packs de cambio gcoin → geckcoin (una sola vía) ---
//
// El geckcoin que entrega cada pack es SIEMPRE gcoinCost * GCOIN_TO_GECKCOIN. Se
// deriva y no se escribe a mano para que no puedan quedar en desacuerdo con la tasa.
export interface ConversionPack {
  id: string;
  /** gcoin que se debita. */
  gcoinCost: number;
  /** geckcoin que se acredita (= gcoinCost * GCOIN_TO_GECKCOIN). */
  geckcoinOut: number;
  tier: DivisaTier;
}

const CONVERSION_COSTS: readonly { id: string; gcoinCost: number; tier: DivisaTier }[] = [
  { id: 'convert.50', gcoinCost: 50, tier: 'monton' },
  { id: 'convert.150', gcoinCost: 150, tier: 'monton' },
  { id: 'convert.250', gcoinCost: 250, tier: 'bolsa' },
  { id: 'convert.500', gcoinCost: 500, tier: 'bolsa' },
  { id: 'convert.1000', gcoinCost: 1000, tier: 'cofre' },
];

export const CONVERSION_PACKS: readonly ConversionPack[] = CONVERSION_COSTS.map((c) => ({
  ...c,
  geckcoinOut: c.gcoinCost * GCOIN_TO_GECKCOIN,
}));

export function conversionPack(id: string): ConversionPack | undefined {
  return CONVERSION_PACKS.find((p) => p.id === id);
}

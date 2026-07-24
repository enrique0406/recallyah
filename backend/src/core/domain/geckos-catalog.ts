// Catálogo de PERSONAJES DE RACHA (geckos) comprables con monedas. El precio vive
// en código y lo manda el SERVIDOR — igual que tag-catalog / divisas-catalog: el
// cliente solo elige qué gecko y con qué moneda. Los tres cuestan lo mismo y se
// compran UNA sola vez (desbloqueo permanente).
import type { GeckoType } from '@prisma/client';

export const GECKO_TYPES: readonly GeckoType[] = ['princesa', 'mago', 'ninja'];

// Un gecko poseído se guarda como un UserItem con este prefijo de sku: reusa el
// inventario de la tienda, sin tabla nueva ni migración. La idempotencia por
// `@@unique([userId, sku])` ya garantiza "comprado una sola vez".
export const GECKO_SKU_PREFIX = 'gecko.';
export function geckoSku(type: GeckoType): string {
  return `${GECKO_SKU_PREFIX}${type}`;
}
export function geckoTypeOfSku(sku: string): GeckoType {
  return sku.slice(GECKO_SKU_PREFIX.length) as GeckoType;
}

// Precio único para los tres: 400 geckcoin (se gana) o 200 gcoin (se compra).
export const GECKO_PRICES = { geckcoin: 400, gcoin: 200 } as const;
export type GeckoCurrency = keyof typeof GECKO_PRICES;
export function geckoPrice(currency: GeckoCurrency): number {
  return GECKO_PRICES[currency];
}

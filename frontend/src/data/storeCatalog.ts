import { apiFetch } from './http';
import type { CoinBalances } from './coins';

// Datos de la TIENDA (catálogo de paquetes de colores). Aparte de `store.ts`,
// que es el store de datos principal de la app — no confundir.

export interface CatalogItem {
  sku: string;
  name: string;
  description: string;
  price: number;
  currency: 'geckcoin' | 'gcoin';
  /** 'color' = paquete de colores; 'skin' = diseño de tarjeta (solo móvil). La
   *  web ignora los skins (no los vende ni los renderiza). Ausente = color. */
  kind?: 'color' | 'skin';
}

export interface StoreState {
  catalog: CatalogItem[];
  ownedSkus: string[];
  balances: CoinBalances;
}

export const EMPTY_STORE: StoreState = {
  catalog: [],
  ownedSkus: [],
  balances: { geckcoin: 0, gcoin: 0 },
};

export function fetchStore(): Promise<StoreState> {
  return apiFetch<StoreState>('/store');
}

// Compra un SKU. El servidor pone el precio; acá solo va el sku. Devuelve el
// estado nuevo (saldos + inventario) para no refetchear. apiFetch ya serializa
// el body; ante fallo lanza ApiError con `code` ('insufficient' | 'already-owned').
export function buyItem(sku: string): Promise<StoreState> {
  return apiFetch<StoreState>('/store/buy', { method: 'POST', body: { sku } });
}

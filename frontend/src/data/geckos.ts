import { apiFetch } from './http';
import type { CoinBalances } from './coins';
import type { GeckoType } from '@/domain/types';

// PERSONAJES DE RACHA (geckos) comprables con monedas. Espejo del módulo `geckos`
// del backend. El servidor pone el precio; el cliente solo elige tipo + moneda.
// `owned` son los COMPRADOS — los desbloqueados por progreso los deriva el cliente
// (de los puntos de la mascota).
export interface GeckoPrices {
  geckcoin: number;
  gcoin: number;
}

export interface GeckosState {
  owned: GeckoType[];
  prices: GeckoPrices;
  balances: CoinBalances;
}

export const EMPTY_GECKOS: GeckosState = {
  owned: [],
  prices: { geckcoin: 400, gcoin: 200 },
  balances: { geckcoin: 0, gcoin: 0 },
};

export function fetchGeckos(): Promise<GeckosState> {
  return apiFetch<GeckosState>('/geckos');
}

// Compra un gecko. Devuelve el estado nuevo (owned + saldos). Ante fallo lanza
// ApiError con `code` ('insufficient' | 'already-owned').
export function buyGecko(type: GeckoType, currency: 'geckcoin' | 'gcoin'): Promise<GeckosState> {
  return apiFetch<GeckosState>('/geckos/buy', { method: 'POST', body: { type, currency } });
}

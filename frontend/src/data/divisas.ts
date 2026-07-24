import { apiFetch } from './http';
import type { CoinBalances } from './coins';

// Datos de DIVISAS: packs IAP de gcoin (recarga con plata real) y packs de cambio
// gcoin → geckcoin. Espejo del módulo divisas del backend y de la app móvil. El
// servidor pone catálogo y montos; el cliente solo manda QUÉ pack (y una clave de
// idempotencia en el cambio). La conversión es de UNA SOLA VÍA (nunca al revés).

export type DivisaTier = 'monton' | 'bolsa' | 'cofre';

export interface IapGcoinPack {
  id: string;
  productId: string;
  gcoin: number;
  tier: DivisaTier;
  priceHint: string;
  bonusPct?: number;
  popular?: boolean;
}

export interface ConversionPack {
  id: string;
  gcoinCost: number;
  geckcoinOut: number;
  tier: DivisaTier;
}

export interface DivisasState {
  balances: CoinBalances;
  iapPacks: IapGcoinPack[];
  conversionPacks: ConversionPack[];
}

export const EMPTY_DIVISAS: DivisasState = {
  balances: { geckcoin: 0, gcoin: 0 },
  iapPacks: [],
  conversionPacks: [],
};

export function fetchDivisas(): Promise<DivisasState> {
  return apiFetch<DivisasState>('/divisas');
}

export interface ConvertResult {
  balances: CoinBalances;
  pack: ConversionPack;
}

// Cambia gcoin por geckcoin. `clientKey` (uuid) hace idempotente el reintento: el
// servidor rebota la segunda vez con la misma clave. Ante fallo lanza ApiError con
// el mensaje del backend ("No te alcanzan las gcoin…").
export function convertPack(packId: string, clientKey: string): Promise<ConvertResult> {
  return apiFetch<ConvertResult>('/divisas/convert', {
    method: 'POST',
    body: { packId, clientKey },
  });
}

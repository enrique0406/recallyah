import { apiFetch } from './http';

// Espejo de la respuesta de /coins del backend. Los nombres son los del servidor
// (español) a propósito: renombrarlos acá crearía un segundo vocabulario para las
// mismas cosas, y con dos monedas parecidas eso es justo lo que no conviene.
export interface CoinBalances {
  geckcoin: number;
  gcoin: number;
}

export interface PendingDay {
  /** Día CERRADO pendiente de cobro ("YYYY-MM-DD"), o null si no hay tarjeta. */
  day: string | null;
  programados: number;
  cumplidos: number;
  cap: number;
  cobrable: number;
  cobrado: boolean;
  puedeDuplicar: boolean;
  adsHabilitados?: boolean;
}

export interface CoinsState {
  balances: CoinBalances;
  pending: PendingDay;
}

export const EMPTY_COINS: CoinsState = {
  balances: { geckcoin: 0, gcoin: 0 },
  pending: {
    day: null,
    programados: 0,
    cumplidos: 0,
    cap: 0,
    cobrable: 0,
    cobrado: false,
    puedeDuplicar: false,
  },
};

export function fetchCoins(): Promise<CoinsState> {
  return apiFetch<CoinsState>('/coins');
}

// Acepta las monedas del día cerrado. Idempotente en el servidor: repetirlo no
// acredita de nuevo, así que un doble tap no hace daño.
export function claimDaily(): Promise<CoinsState> {
  return apiFetch<CoinsState>('/coins/claim', { method: 'POST' });
}

// Duplica lo cobrado tras ver un anuncio. Responde 403 mientras ADS_ENABLED esté
// apagado en el backend, que es el estado normal por ahora.
export function claimAdBonus(): Promise<CoinsState> {
  return apiFetch<CoinsState>('/coins/ad-bonus', { method: 'POST' });
}

export function claimAdReward(watchId?: string): Promise<CoinsState> {
  return apiFetch<CoinsState>('/coins/ad-reward', {
    method: 'POST',
    body: watchId ? { watchId } : {},
  });
}

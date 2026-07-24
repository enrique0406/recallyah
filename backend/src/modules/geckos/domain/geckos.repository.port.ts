import type { Currency, GeckoType } from '@prisma/client';
import type { CoinBalances } from '../../coins/domain/coins.repository.port';

export interface BuyGeckoInput {
  userId: string;
  type: GeckoType;
  price: number;
  currency: Currency;
}

/** Los dos finales legítimos de una compra, distinguidos igual que en la tienda:
 *  "no te alcanza" manda a ganar monedas, "ya lo tenés" manda a usarlo. */
export type BuyGeckoFailure = 'insufficient' | 'already-owned';

export type BuyGeckoResult =
  | { ok: true; balances: CoinBalances; owned: GeckoType[] }
  | { ok: false; reason: BuyGeckoFailure; balances: CoinBalances; owned: GeckoType[] };

export interface GeckosRepository {
  /** Geckos que el usuario COMPRÓ (no incluye los que abrió por progreso). */
  owned(userId: string): Promise<GeckoType[]>;

  /**
   * Cobra el precio y marca el gecko como poseído, ATÓMICAMENTE. El precio nunca
   * viene del cliente (lo pone el catálogo) y el descuento es CONDICIONAL
   * (`amount >= price`), no un lee-resta-guarda con carrera. Calca `store.purchase`.
   */
  buy(input: BuyGeckoInput): Promise<BuyGeckoResult>;
}

export const GECKOS_REPOSITORY = Symbol('GECKOS_REPOSITORY');

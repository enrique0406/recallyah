import type { Currency } from '@prisma/client';
import type { CoinBalances } from '../../coins/domain/coins.repository.port';

export interface PurchaseInput {
  userId: string;
  sku: string;
  price: number;
  currency: Currency;
}

/**
 * Por qué falló una compra. Son los DOS casos legítimos, y se distinguen a
 * propósito: "no te alcanza" manda a ganar monedas, "ya lo tenés" manda a usarlo.
 * Un único error genérico haría que la UI mienta en uno de los dos.
 */
export type PurchaseFailure = 'insufficient' | 'already-owned';

export type PurchaseResult =
  | { ok: true; balances: CoinBalances; ownedSkus: string[] }
  | { ok: false; reason: PurchaseFailure; balances: CoinBalances; ownedSkus: string[] };

export interface StoreRepository {
  /** SKUs que posee el usuario. Se usa tanto para la vitrina como para validar color. */
  ownedSkus(userId: string): Promise<string[]>;

  /**
   * Cobra el precio y entrega el ítem, ATÓMICAMENTE.
   *
   * El precio NUNCA viene del cliente: lo pone el catálogo del servidor. Y el
   * descuento es CONDICIONAL (`amount >= price` en el WHERE), no un
   * "leé el saldo, restá y guardá" — eso último tiene carrera y deja saldos
   * negativos con dos toques rápidos.
   */
  purchase(input: PurchaseInput): Promise<PurchaseResult>;
}

export const STORE_REPOSITORY = Symbol('STORE_REPOSITORY');

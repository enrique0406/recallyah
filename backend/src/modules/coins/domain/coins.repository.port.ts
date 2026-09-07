import type { Currency } from '@prisma/client';

export interface CoinBalances {
  geckcoin: number;
  gcoin: number;
}

// Resultado de intentar acreditar. `applied: false` significa que esa clave de
// idempotencia YA se había usado: no es un error, es el camino feliz de un reintento.
export interface CreditResult {
  applied: boolean;
  balances: CoinBalances;
}

export interface CreditInput {
  userId: string;
  currency: Currency;
  delta: number;
  reason: string;
  /** Clave de exactamente-una-vez. Ver el comentario de `coin_ledger` en el schema. */
  idempotencyKey: string;
  meta?: Record<string, unknown>;
}

export interface CoinsRepository {
  balances(userId: string): Promise<CoinBalances>;
  /**
   * ÚNICO camino de escritura de la economía. Escribe la fila del libro mayor y el
   * saldo en la misma transacción; si la clave ya existía, no toca nada.
   *
   * Nada más debe escribir `coin_balances`: si alguien la actualiza por afuera, el
   * saldo se despega del libro y no hay forma de saber cuál miente.
   */
  credit(input: CreditInput): Promise<CreditResult>;
  /** ¿Ya existe un movimiento con esa clave? Para mostrar "ya cobraste hoy". */
  hasEntry(userId: string, idempotencyKey: string): Promise<boolean>;
  /**
   * El `delta` del movimiento con esa clave, o `null` si no existe. Lo usa el
   * webhook de RevenueCat para revertir un refund por EXACTAMENTE lo que se
   * acreditó en su día, sin depender del catálogo (que pudo cambiar de monto).
   */
  entryDelta(userId: string, idempotencyKey: string): Promise<number | null>;
}

export const COINS_REPOSITORY = Symbol('COINS_REPOSITORY');

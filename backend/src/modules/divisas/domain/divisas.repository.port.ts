import type { CoinBalances } from '../../coins/domain/coins.repository.port';

// Puerto del repositorio de DIVISAS. Solo la CONVERSIÓN vive acá: es la única
// operación que baja un saldo mirando una condición a mitad de camino, así que
// necesita su propia transacción interactiva (como la compra del store). El
// crédito de gcoin por IAP NO pasa por acá: reutiliza CoinsRepository.credit().

export type ConvertFailure = 'insufficient' | 'duplicate';

export interface ConvertInput {
  userId: string;
  /** Idempotencia del request (uuid del cliente): reintentar no cambia dos veces. */
  clientKey: string;
  gcoinCost: number;
  geckcoinOut: number;
}

export interface ConvertResult {
  ok: boolean;
  /** Solo cuando ok=false. `duplicate` = el reintento de un cambio ya hecho. */
  reason?: ConvertFailure;
  balances: CoinBalances;
}

export interface DivisasRepository {
  /**
   * Cambia gcoin por geckcoin ATÓMICAMENTE (o nada). Debita gcoin con condición de
   * saldo, escribe las DOS filas del libro (débito gcoin + crédito geckcoin) y sube
   * el saldo de geckcoin, todo en una transacción. Idempotente por `clientKey`.
   */
  convert(input: ConvertInput): Promise<ConvertResult>;
}

export const DIVISAS_REPOSITORY = Symbol('DIVISAS_REPOSITORY');

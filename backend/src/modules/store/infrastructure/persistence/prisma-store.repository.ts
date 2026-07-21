import { Injectable } from '@nestjs/common';
import { Prisma, Currency } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CoinBalances } from '../../../coins/domain/coins.repository.port';
import type {
  PurchaseInput,
  PurchaseResult,
  StoreRepository,
} from '../../domain/store.repository.port';

const CERO: CoinBalances = { geckcoin: 0, gcoin: 0 };

export const REASON_PURCHASE = 'store_purchase';

/** Clave de exactamente-una-vez de una compra. Un SKU se compra UNA vez. */
export function buyKey(sku: string): string {
  return `buy:${sku}`;
}

@Injectable()
export class PrismaStoreRepository implements StoreRepository {
  constructor(private readonly prisma: PrismaService) {}

  async ownedSkus(userId: string): Promise<string[]> {
    const filas = await this.prisma.userItem.findMany({
      where: { userId },
      select: { sku: true },
    });
    return filas.map((f) => f.sku);
  }

  private async balances(userId: string): Promise<CoinBalances> {
    const filas = await this.prisma.coinBalance.findMany({
      where: { userId },
      select: { currency: true, amount: true },
    });
    const out = { ...CERO };
    for (const f of filas) out[f.currency] = f.amount;
    return out;
  }

  // Cobrar + entregar, o nada.
  //
  // ⚠️ ESTA ES LA ÚNICA TRANSACCIÓN INTERACTIVA DEL PROYECTO. El resto usa
  // $transaction de ARRAY, y con razón: es más simple y no mantiene la conexión
  // tomada. Acá no alcanza — hay que MIRAR cuántas filas actualizó el descuento
  // condicional para decidir si seguir o abortar, y un array no permite ramificar
  // a mitad de camino.
  //
  // El orden importa y no es casual:
  //   1. DESCONTAR con condición (`amount: { gte: price }`). Si el saldo no
  //      alcanza, updateMany devuelve count 0 — sin lanzar, sin dejar el saldo
  //      negativo, y sin haber leído nada antes (que es donde estaría la carrera).
  //   2. LIBRO MAYOR con delta negativo. Su unique (userId, idempotencyKey)
  //      revienta si ya se compró, y revierte el descuento del paso 1.
  //   3. INVENTARIO. Su unique (userId, sku) es la segunda red por lo mismo.
  //
  // Descontar PRIMERO es deliberado: si el paso 2 o 3 falla, la transacción
  // revierte el cobro. Al revés (entregar y después cobrar) un fallo dejaría el
  // ítem regalado.
  async purchase(input: PurchaseInput): Promise<PurchaseResult> {
    const { userId, sku, price, currency } = input;

    try {
      await this.prisma.$transaction(async (tx) => {
        const descuento = await tx.coinBalance.updateMany({
          where: { userId, currency, amount: { gte: price } },
          data: { amount: { decrement: price } },
        });
        if (descuento.count !== 1) throw new SinSaldo();

        await tx.coinLedger.create({
          data: {
            userId,
            currency,
            delta: -price,
            reason: REASON_PURCHASE,
            idempotencyKey: buyKey(sku),
            meta: { sku } as Prisma.InputJsonValue,
          },
        });

        await tx.userItem.create({
          data: { userId, sku, paidAmount: price, paidIn: currency },
        });
      });
    } catch (e) {
      const [balances, ownedSkus] = await Promise.all([
        this.balances(userId),
        this.ownedSkus(userId),
      ]);
      if (e instanceof SinSaldo) {
        return { ok: false, reason: 'insufficient', balances, ownedSkus };
      }
      if (esClaveRepetida(e)) {
        // Ya lo tenía. No es un error del usuario: es un doble toque, o dos
        // pestañas. El cobro quedó revertido por la transacción.
        return { ok: false, reason: 'already-owned', balances, ownedSkus };
      }
      throw e;
    }

    const [balances, ownedSkus] = await Promise.all([
      this.balances(userId),
      this.ownedSkus(userId),
    ]);
    return { ok: true, balances, ownedSkus };
  }
}

/** Señal interna para abortar la transacción sin saldo suficiente. */
class SinSaldo extends Error {}

// P2002 = violación de restricción única en Prisma.
function esClaveRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

export { Currency };

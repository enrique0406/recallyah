import { Injectable } from '@nestjs/common';
import { Prisma, GeckoType } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CoinBalances } from '../../../coins/domain/coins.repository.port';
import {
  GECKO_SKU_PREFIX,
  geckoSku,
  geckoTypeOfSku,
} from '../../../../core/domain/geckos-catalog';
import type {
  BuyGeckoInput,
  BuyGeckoResult,
  GeckosRepository,
} from '../../domain/geckos.repository.port';

const CERO: CoinBalances = { geckcoin: 0, gcoin: 0 };

export const REASON_GECKO = 'gecko_purchase';

/** Clave de exactamente-una-vez: un gecko se compra UNA vez por usuario. */
export function geckoBuyKey(type: GeckoType): string {
  return `gecko-buy:${type}`;
}

@Injectable()
export class PrismaGeckosRepository implements GeckosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async owned(userId: string): Promise<GeckoType[]> {
    const filas = await this.prisma.userItem.findMany({
      where: { userId, sku: { startsWith: GECKO_SKU_PREFIX } },
      select: { sku: true },
    });
    return filas.map((f) => geckoTypeOfSku(f.sku));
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

  // Mismo molde que store.purchase (la única transacción interactiva del proyecto):
  // descontar condicional PRIMERO, ledger negativo (unique = idempotencia), y
  // entregar el ítem. Si algo falla, la transacción revierte el cobro.
  async buy(input: BuyGeckoInput): Promise<BuyGeckoResult> {
    const { userId, type, price, currency } = input;
    const sku = geckoSku(type);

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
            reason: REASON_GECKO,
            idempotencyKey: geckoBuyKey(type),
            meta: { type } as Prisma.InputJsonValue,
          },
        });

        await tx.userItem.create({
          data: { userId, sku, paidAmount: price, paidIn: currency },
        });
      });
    } catch (e) {
      const [balances, owned] = await Promise.all([
        this.balances(userId),
        this.owned(userId),
      ]);
      if (e instanceof SinSaldo) {
        return { ok: false, reason: 'insufficient', balances, owned };
      }
      if (esClaveRepetida(e)) {
        return { ok: false, reason: 'already-owned', balances, owned };
      }
      throw e;
    }

    const [balances, owned] = await Promise.all([
      this.balances(userId),
      this.owned(userId),
    ]);
    return { ok: true, balances, owned };
  }
}

/** Señal interna para abortar la transacción sin saldo suficiente. */
class SinSaldo extends Error {}

// P2002 = violación de restricción única en Prisma (ya lo tenía).
function esClaveRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

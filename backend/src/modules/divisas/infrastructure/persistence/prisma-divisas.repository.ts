import { Injectable } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type { CoinBalances } from '../../../coins/domain/coins.repository.port';
import type {
  ConvertInput,
  ConvertResult,
  DivisasRepository,
} from '../../domain/divisas.repository.port';

const CERO: CoinBalances = { geckcoin: 0, gcoin: 0 };

// Razones del libro mayor para el cambio. Son VarChar (no enum de Prisma), así que
// agregar razones nuevas NO necesita migración. Dos filas por cambio: el débito de
// gcoin y el crédito de geckcoin, para que el libro cuente la historia completa.
export const REASON_CONVERT_OUT = 'convert_out';
export const REASON_CONVERT_IN = 'convert_in';

@Injectable()
export class PrismaDivisasRepository implements DivisasRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async balances(userId: string): Promise<CoinBalances> {
    const filas = await this.prisma.coinBalance.findMany({
      where: { userId },
      select: { currency: true, amount: true },
    });
    const out = { ...CERO };
    for (const f of filas) out[f.currency] = f.amount;
    return out;
  }

  // Cambiar gcoin por geckcoin, atómico. Espejo de la compra del store (la única
  // otra transacción interactiva del proyecto), y el orden importa por lo mismo:
  //   1. DEBITAR gcoin con condición (gte). count!=1 → sin saldo, sin leer antes
  //      (que es donde estaría la carrera), sin dejar el saldo negativo.
  //   2. LIBRO gcoin (delta -). Su unique (userId, key) revienta el reintento y
  //      revierte TODO (incluido el débito del paso 1): no hay doble cambio.
  //   3. ACREDITAR geckcoin (upsert increment).
  //   4. LIBRO geckcoin (delta +). Segunda ancla de idempotencia (:in).
  //
  // Debitar PRIMERO es deliberado: si algo falla después, la transacción revierte
  // el cobro. Al revés, un fallo dejaría geckcoin regalado.
  async convert(input: ConvertInput): Promise<ConvertResult> {
    const { userId, clientKey, gcoinCost, geckcoinOut } = input;
    const meta = { clientKey, gcoinCost, geckcoinOut } as Prisma.InputJsonValue;

    try {
      await this.prisma.$transaction(async (tx) => {
        const debito = await tx.coinBalance.updateMany({
          where: { userId, currency: Currency.gcoin, amount: { gte: gcoinCost } },
          data: { amount: { decrement: gcoinCost } },
        });
        if (debito.count !== 1) throw new SinSaldo();

        await tx.coinLedger.create({
          data: {
            userId,
            currency: Currency.gcoin,
            delta: -gcoinCost,
            reason: REASON_CONVERT_OUT,
            idempotencyKey: `convert:${clientKey}:out`,
            meta,
          },
        });

        await tx.coinBalance.upsert({
          where: { userId_currency: { userId, currency: Currency.geckcoin } },
          create: { userId, currency: Currency.geckcoin, amount: geckcoinOut },
          update: { amount: { increment: geckcoinOut } },
        });

        await tx.coinLedger.create({
          data: {
            userId,
            currency: Currency.geckcoin,
            delta: geckcoinOut,
            reason: REASON_CONVERT_IN,
            idempotencyKey: `convert:${clientKey}:in`,
            meta,
          },
        });
      });
    } catch (e) {
      const balances = await this.balances(userId);
      if (e instanceof SinSaldo) return { ok: false, reason: 'insufficient', balances };
      if (esClaveRepetida(e)) return { ok: false, reason: 'duplicate', balances };
      throw e;
    }

    return { ok: true, balances: await this.balances(userId) };
  }
}

/** Señal interna para abortar la transacción sin saldo suficiente. */
class SinSaldo extends Error {}

// P2002 = violación de restricción única en Prisma.
function esClaveRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

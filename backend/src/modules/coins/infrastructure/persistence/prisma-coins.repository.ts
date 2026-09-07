import { Injectable } from '@nestjs/common';
import { Prisma, Currency } from '@prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';
import type {
  CoinBalances,
  CoinsRepository,
  CreditInput,
  CreditResult,
} from '../../domain/coins.repository.port';

const CERO: CoinBalances = { geckcoin: 0, gcoin: 0 };

@Injectable()
export class PrismaCoinsRepository implements CoinsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async balances(userId: string): Promise<CoinBalances> {
    const filas = await this.prisma.coinBalance.findMany({
      where: { userId },
      select: { currency: true, amount: true },
    });
    const out = { ...CERO };
    for (const f of filas) out[f.currency] = f.amount;
    return out;
  }

  async hasEntry(userId: string, idempotencyKey: string): Promise<boolean> {
    const fila = await this.prisma.coinLedger.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      select: { id: true },
    });
    return fila !== null;
  }

  async entryDelta(userId: string, idempotencyKey: string): Promise<number | null> {
    const fila = await this.prisma.coinLedger.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      select: { delta: true },
    });
    return fila?.delta ?? null;
  }

  // Escribe el movimiento y el saldo ATÓMICAMENTE.
  //
  // La idempotencia no la hace un "chequeá y después escribí" (que tiene carrera):
  // la hace el unique de (userId, idempotencyKey). Si la fila ya existe, el `create`
  // tira P2002, la transacción entera se revierte y el saldo NO se toca. Dos
  // reclamos simultáneos del mismo día: uno acredita, el otro rebota.
  //
  // Es un $transaction de ARRAY, no interactivo, igual que el resto del repo.
  async credit(input: CreditInput): Promise<CreditResult> {
    const { userId, currency, delta, reason, idempotencyKey, meta } = input;
    try {
      await this.prisma.$transaction([
        this.prisma.coinLedger.create({
          data: {
            userId,
            currency,
            delta,
            reason,
            idempotencyKey,
            meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined,
          },
        }),
        this.prisma.coinBalance.upsert({
          where: { userId_currency: { userId, currency } },
          create: { userId, currency, amount: delta },
          update: { amount: { increment: delta } },
        }),
      ]);
      return { applied: true, balances: await this.balances(userId) };
    } catch (e) {
      if (esClaveRepetida(e)) {
        // Reintento de algo ya acreditado. No es un error: es el caso que la clave
        // de idempotencia existe para cubrir. Devolvemos el saldo tal como está.
        return { applied: false, balances: await this.balances(userId) };
      }
      throw e;
    }
  }
}

// P2002 = violación de restricción única en Prisma.
function esClaveRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

// Re-export para que los casos de uso no importen de @prisma/client directamente.
export { Currency };

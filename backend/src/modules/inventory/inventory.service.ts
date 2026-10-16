import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { localNow } from '../../core/domain/tz';
import { XP_START_DAY, xpForKind } from '../../core/domain/pet-points';
import {
  BOOST_HOURS,
  CHEST_PRICES,
  CONSUMABLES,
  FONDO_PRICES,
  POTION_MULTIPLIER,
  boostExtra,
  isConsumable,
} from '../../core/domain/shop';
import { CHEST_FONDOS, type ChestKind } from '../../core/domain/chests';

export const REASON_SHOP = 'shop_consumable';
export const REASON_BOOST = 'boost';

export interface InventoryState {
  /** Cantidad por tipo (pociones, protector, cupos, IA). */
  items: Record<string, number>;
  /** Poción activa, si hay. */
  boost: { kind: string; multiplier: number; endsAt: string } | null;
  precios: typeof CONSUMABLES;
  fondos: { precio: typeof FONDO_PRICES; tiene: string[] };
  cofres: typeof CHEST_PRICES;
  balances: { geckcoin: number; gcoin: number };
}

// Inventario + consumibles de la tienda + pociones activas (spec Partes 8, 10, 11).
@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async state(userId: string): Promise<InventoryState> {
    const [rows, boost, bal, fondos] = await Promise.all([
      this.prisma.inventoryItem.findMany({ where: { userId, qty: { gt: 0 } }, select: { kind: true, qty: true } }),
      this.activeBoost(userId),
      this.prisma.coinBalance.findMany({ where: { userId }, select: { currency: true, amount: true } }),
      this.prisma.userItem.findMany({ where: { userId, sku: { startsWith: 'fondo.' } }, select: { sku: true } }),
    ]);
    const balances = { geckcoin: 0, gcoin: 0 };
    for (const b of bal) balances[b.currency] = b.amount;
    return {
      items: Object.fromEntries(rows.map((r) => [r.kind, r.qty])),
      boost: boost ? { kind: boost.kind, multiplier: boost.multiplier, endsAt: boost.endsAt.toISOString() } : null,
      precios: CONSUMABLES,
      fondos: { precio: FONDO_PRICES, tiene: fondos.map((f) => f.sku.slice('fondo.'.length)) },
      cofres: CHEST_PRICES,
      balances,
    };
  }

  activeBoost(userId: string) {
    return this.prisma.xpBoost.findFirst({
      where: { userId, endsAt: { gt: new Date() } },
      orderBy: { endsAt: 'desc' },
    });
  }

  /**
   * Compra un consumible (se puede repetir). El precio sale del servidor según la
   * moneda elegida. `purchaseId` hace idempotente ESA compra (un reintento de red
   * no cobra dos veces). Misma receta que la tienda: descontar con condición →
   * libro mayor → inventario, todo en una transacción.
   */
  async buy(userId: string, kind: string, currency: 'geckcoin' | 'gcoin', purchaseId: string): Promise<InventoryState> {
    if (!isConsumable(kind)) throw new BadRequestException({ code: 'unknown-sku', message: 'Ese artículo no existe.' });
    // Oscar (16 oct): una poción solo se compra si no tiene ya esa misma.
    if (kind.startsWith('pocion')) {
      const ya = await this.prisma.inventoryItem.findUnique({ where: { userId_kind: { userId, kind } }, select: { qty: true } });
      if (ya && ya.qty > 0) throw new ConflictException({ code: 'already-have', message: 'Ya tiene esta poción.' });
    }
    const price = CONSUMABLES[kind][currency];
    const cur = currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
    try {
      await this.prisma.$transaction(async (tx) => {
        const off = await tx.coinBalance.updateMany({
          where: { userId, currency: cur, amount: { gte: price } },
          data: { amount: { decrement: price } },
        });
        if (off.count !== 1) throw new SinSaldo();
        await tx.coinLedger.create({
          data: {
            userId,
            currency: cur,
            delta: -price,
            reason: REASON_SHOP,
            idempotencyKey: `shop:${kind}:${purchaseId}`,
            meta: { kind } as Prisma.InputJsonValue,
          },
        });
        await tx.inventoryItem.upsert({
          where: { userId_kind: { userId, kind } },
          create: { userId, kind, qty: 1 },
          update: { qty: { increment: 1 } },
        });
      });
    } catch (e) {
      if (e instanceof SinSaldo) {
        throw new ConflictException({ code: 'insufficient', message: 'No le alcanzan las monedas.' });
      }
      // Reintento de la misma compra: ya se cobró y entregó una vez.
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
    return this.state(userId);
  }

  /** Compra un fondo (una sola vez; el unique de user_items impide la doble compra). */
  async buyFondo(userId: string, fondoId: string, currency: 'geckcoin' | 'gcoin'): Promise<InventoryState> {
    if (!(CHEST_FONDOS as readonly string[]).includes(fondoId)) {
      throw new BadRequestException({ code: 'unknown-sku', message: 'Ese fondo no existe.' });
    }
    const ya = await this.prisma.userItem.findFirst({ where: { userId, sku: `fondo.${fondoId}` }, select: { id: true } });
    if (ya) throw new ConflictException({ code: 'already-owned', message: 'Ya tiene ese fondo.' });
    const price = FONDO_PRICES[currency];
    const cur = currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
    try {
      await this.charge(userId, cur, price, `fondo-buy:${fondoId}`, { fondoId }, async (tx) => {
        await tx.userItem.create({ data: { userId, sku: `fondo.${fondoId}`, paidAmount: price, paidIn: cur } });
      });
    } catch (e) {
      if (!esRepetida(e)) throw e;
      throw new ConflictException({ code: 'already-owned', message: 'Ya tiene ese fondo.' });
    }
    return this.state(userId);
  }

  /** Compra un cofre: se crea sin abrir y la app lo muestra enseguida. */
  async buyChest(userId: string, kind: ChestKind, currency: 'geckcoin' | 'gcoin', purchaseId: string) {
    const price = CHEST_PRICES[kind][currency];
    const cur = currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
    const sourceKey = `tienda:${purchaseId}`;
    try {
      await this.charge(userId, cur, price, `chest-buy:${purchaseId}`, { kind }, async (tx) => {
        await tx.chest.create({ data: { userId, kind, source: 'tienda', sourceKey } });
      });
    } catch (e) {
      if (!esRepetida(e)) throw e; // reintento: ya se cobró y se creó
    }
    const chest = await this.prisma.chest.findUniqueOrThrow({
      where: { userId_sourceKey: { userId, sourceKey } },
      select: { id: true, kind: true, source: true },
    });
    return { chest, state: await this.state(userId) };
  }

  /** Descontar con condición → libro mayor → entregar, todo o nada. */
  private async charge(
    userId: string,
    cur: Currency,
    price: number,
    key: string,
    meta: Record<string, string>,
    deliver: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const off = await tx.coinBalance.updateMany({
          where: { userId, currency: cur, amount: { gte: price } },
          data: { amount: { decrement: price } },
        });
        if (off.count !== 1) throw new SinSaldo();
        await tx.coinLedger.create({
          data: { userId, currency: cur, delta: -price, reason: REASON_SHOP, idempotencyKey: key, meta: meta as Prisma.InputJsonValue },
        });
        await deliver(tx);
      });
    } catch (e) {
      if (e instanceof SinSaldo) throw new ConflictException({ code: 'insufficient', message: 'No le alcanzan las monedas.' });
      throw e;
    }
  }

  /**
   * Activa una poción de XP por BOOST_HOURS. Si ya hay una activa, no se pisa
   * (se perdería lo que queda): code 'boost-active'.
   */
  async usePotion(userId: string, kind: string): Promise<InventoryState> {
    const multiplier = POTION_MULTIPLIER[kind];
    if (!multiplier) throw new BadRequestException({ code: 'not-potion', message: 'Eso no es una poción.' });
    if (await this.activeBoost(userId)) {
      throw new ConflictException({ code: 'boost-active', message: 'Ya tiene una poción activa.' });
    }
    await this.prisma.$transaction(async (tx) => {
      const off = await tx.inventoryItem.updateMany({
        where: { userId, kind, qty: { gte: 1 } },
        data: { qty: { decrement: 1 } },
      });
      if (off.count !== 1) throw new ConflictException({ code: 'none', message: 'No tiene esa poción.' });
      await tx.xpBoost.create({
        data: { userId, kind, multiplier, endsAt: new Date(Date.now() + BOOST_HOURS * 3600_000) },
      });
    });
    return this.state(userId);
  }

  /**
   * Lo llama el completado ANTES de recalcular los puntos: si el item quedó
   * completo HOY con una poción activa, guarda el XP extra; si se desmarcó, lo
   * quita. Clave `boost:<día>:<item>` → una vez por item y día.
   */
  async applyBoost(userId: string, itemId: string, day: string): Promise<void> {
    const key = `boost:${day}:${itemId}`;
    const [item, user, comp, boost] = await Promise.all([
      this.prisma.item.findFirst({
        where: { id: itemId, userId },
        select: { isHabit: true, date: true, targetType: true, targetCount: true },
      }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
      this.prisma.completion.findUnique({ where: { itemId_day: { itemId, day } }, select: { count: true } }),
      this.activeBoost(userId),
    ]);
    if (!item || day < XP_START_DAY) return;
    const veces = item.targetType === 'daily' && item.targetCount && item.targetCount > 1 ? item.targetCount : 1;
    const complete = !!comp && comp.count >= veces;
    if (!complete) {
      await this.prisma.xpBonus.deleteMany({ where: { userId, idempotencyKey: key } });
      return;
    }
    if (!boost || day !== localNow(user?.timezone ?? 'UTC').day) return;
    const extra = boostExtra(xpForKind(item.date ? 'event' : item.isHabit ? 'habit' : 'routine'), boost.multiplier);
    if (extra <= 0) return;
    await this.prisma.xpBonus.upsert({
      where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
      create: { userId, delta: extra, reason: REASON_BOOST, idempotencyKey: key },
      update: {},
    });
  }
}

class SinSaldo extends Error {}

function esRepetida(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

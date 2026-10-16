import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { addDays, dayKeyToDate, toDayKey } from '../../core/domain/dates';
import { CONSUMABLES } from '../../core/domain/shop';

// Protector de racha (spec Parte 11 + decisiones de Oscar del 15 oct 2026).
// La racha = días SEGUIDOS en que abrió la app (app_days) + días salvados
// (streak_saves). Al entrar, si faltó SOLO ayer:
//  · con protector → se gasta solo y la app muestra "¡Protector usado!";
//  · sin protector → "su racha está en riesgo": salvarla con 1 video por
//    semana o pagando lo mismo que un protector (150 geckoins / 75 gcoins).
// Si faltó 2 días o más, la racha se pierde y no se gasta nada (un protector
// cubre UN día).

export const VIDEO_SAVE_DAYS = 7;

export type StreakCheck =
  | { tipo: 'usado'; dia: string; racha: number; quedan: number }
  | { tipo: 'riesgo'; dia: string; racha: number; video: boolean; precio: { geckcoin: number; gcoin: number } }
  | null;

@Injectable()
export class StreakService {
  constructor(private readonly prisma: PrismaService) {}

  async savedDays(userId: string): Promise<string[]> {
    const rows = await this.prisma.streakSave.findMany({ where: { userId }, select: { day: true }, orderBy: { day: 'asc' } });
    return rows.map((r) => r.day);
  }

  /** Días que cuentan para la racha: abiertos + salvados. */
  private async streakDays(userId: string): Promise<Set<string>> {
    const [open, saved] = await Promise.all([
      this.prisma.appDay.findMany({ where: { userId }, select: { day: true } }),
      this.savedDays(userId),
    ]);
    return new Set([...open.map((d) => d.day), ...saved]);
  }

  /** Racha que termina en `day` (inclusive). */
  private streakEndingAt(days: Set<string>, day: string): number {
    let n = 0;
    let cur = dayKeyToDate(day);
    while (days.has(toDayKey(cur)) && n < 3650) {
      n++;
      cur = addDays(cur, -1);
    }
    return n;
  }

  /** ¿Solo faltó ayer y había racha antes? Devuelve el día perdido y la racha anterior. */
  private async missedYesterday(userId: string, today: string) {
    const days = await this.streakDays(userId);
    const ayer = toDayKey(addDays(dayKeyToDate(today), -1));
    const anteayer = toDayKey(addDays(dayKeyToDate(today), -2));
    if (days.has(ayer) || !days.has(anteayer)) return null;
    return { dia: ayer, racha: this.streakEndingAt(days, anteayer) };
  }

  private async videoAvailable(userId: string): Promise<boolean> {
    const since = new Date(Date.now() - VIDEO_SAVE_DAYS * 24 * 3600_000);
    const n = await this.prisma.streakSave.count({ where: { userId, method: 'video', createdAt: { gte: since } } });
    return n === 0;
  }

  /** Lo llama el registro del día (app-days/touch). Usa el protector si hay. */
  async check(userId: string, today: string): Promise<StreakCheck> {
    const miss = await this.missedYesterday(userId, today);
    if (!miss) return null;

    // Protector automático: descontar uno y guardar el día, todo o nada.
    try {
      const usado = await this.prisma.$transaction(async (tx) => {
        const off = await tx.inventoryItem.updateMany({
          where: { userId, kind: 'protector', qty: { gte: 1 } },
          data: { qty: { decrement: 1 } },
        });
        if (off.count !== 1) return false;
        await tx.streakSave.create({ data: { userId, day: miss.dia, method: 'protector' } });
        return true;
      });
      if (usado) {
        const inv = await this.prisma.inventoryItem.findUnique({
          where: { userId_kind: { userId, kind: 'protector' } },
          select: { qty: true },
        });
        // +1 por el día salvado, +1 por hoy (ya registrado al entrar).
        return { tipo: 'usado', dia: miss.dia, racha: miss.racha + 2, quedan: inv?.qty ?? 0 };
      }
    } catch (e) {
      // Otro dispositivo lo salvó a la vez: ya no hay nada que hacer.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null;
      throw e;
    }

    return {
      tipo: 'riesgo',
      dia: miss.dia,
      racha: miss.racha,
      video: await this.videoAvailable(userId),
      precio: CONSUMABLES.protector,
    };
  }

  /** Salva el día perdido con un video (1 por semana) o pagando. */
  async save(userId: string, today: string, method: 'video' | 'geckcoin' | 'gcoin'): Promise<{ streakSaves: string[] }> {
    const miss = await this.missedYesterday(userId, today);
    if (!miss) throw new BadRequestException({ code: 'nothing', message: 'No hay racha que salvar.' });

    if (method === 'video') {
      if (!(await this.videoAvailable(userId))) {
        throw new ConflictException({ code: 'video-used', message: 'Ya usó el video de esta semana.' });
      }
      await this.prisma.streakSave.create({ data: { userId, day: miss.dia, method } }).catch(ignoreRepeat);
      return { streakSaves: await this.savedDays(userId) };
    }

    const price = CONSUMABLES.protector[method];
    const cur = method === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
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
            reason: 'streak_save',
            idempotencyKey: `streak-save:${miss.dia}`,
            meta: { day: miss.dia } as Prisma.InputJsonValue,
          },
        });
        await tx.streakSave.create({ data: { userId, day: miss.dia, method } });
      });
    } catch (e) {
      if (e instanceof SinSaldo) throw new ConflictException({ code: 'insufficient', message: 'No le alcanzan las monedas.' });
      ignoreRepeat(e);
    }
    return { streakSaves: await this.savedDays(userId) };
  }
}

class SinSaldo extends Error {}

/** Ya estaba salvado (doble toque, otro dispositivo): no es error. */
function ignoreRepeat(e: unknown): void {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return;
  throw e;
}

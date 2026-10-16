import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { PrismaCoinsRepository, Currency } from '../../coins/infrastructure/persistence/prisma-coins.repository';
import { localNow } from '../../../core/domain/tz';

// Monedas AL INSTANTE (Oscar, 15 oct 2026): al completar un HÁBITO o un EVENTO entra
// directo al monedero +2 geckoins, con tope de 12 por día (6 completados). Las
// rutinas no dan monedas: desbloquean cofres (spec Parte 8).
// Reglas para que no se pueda abusar:
//  · solo el día LOCAL de hoy del usuario (marcar días pasados no paga);
//  · una vez por item y día (clave de idempotencia `complete:<día>:<item>`):
//    desmarcar y volver a marcar no paga dos veces;
//  · desmarcar NO descuenta (lo ganado queda en el libro mayor).
export const COINS_PER_COMPLETION = 2;
export const DAILY_COMPLETION_COIN_CAP = 12;
export const REASON_COMPLETION = 'completion';

@Injectable()
export class CompletionCoinsService {
  private readonly coins: PrismaCoinsRepository;
  constructor(private readonly prisma: PrismaService) {
    this.coins = new PrismaCoinsRepository(prisma);
  }

  /** Acredita si corresponde. Devuelve las geckoins acreditadas (0 o 2). */
  async grant(userId: string, itemId: string, day: string): Promise<number> {
    const [item, user, comp] = await Promise.all([
      this.prisma.item.findFirst({
        where: { id: itemId, userId },
        select: { isHabit: true, date: true, archived: true, targetType: true, targetCount: true },
      }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
      this.prisma.completion.findUnique({ where: { itemId_day: { itemId, day } }, select: { count: true } }),
    ]);
    if (!item || item.archived) return 0;
    if (!item.isHabit && !item.date) return 0; // rutina
    if (day !== localNow(user?.timezone ?? 'UTC').day) return 0;
    const veces = item.targetType === 'daily' && item.targetCount && item.targetCount > 1 ? item.targetCount : 1;
    if (!comp || comp.count < veces) return 0;

    const prefix = `complete:${day}:`;
    const hoy = await this.prisma.coinLedger.count({
      where: { userId, reason: REASON_COMPLETION, idempotencyKey: { startsWith: prefix } },
    });
    if (hoy * COINS_PER_COMPLETION >= DAILY_COMPLETION_COIN_CAP) return 0;

    const res = await this.coins.credit({
      userId,
      currency: Currency.geckcoin,
      delta: COINS_PER_COMPLETION,
      reason: REASON_COMPLETION,
      idempotencyKey: `${prefix}${itemId}`,
      meta: { itemId, day, kind: item.date ? 'event' : 'habit' },
    });
    return res.applied ? COINS_PER_COMPLETION : 0;
  }
}

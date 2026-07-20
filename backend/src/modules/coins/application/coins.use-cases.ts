import { Inject, Injectable } from '@nestjs/common';
import { Currency } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { COINS_REPOSITORY, type CoinsRepository } from '../domain/coins.repository.port';
import type { CoinBalances } from '../domain/coins.repository.port';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { localNow } from '../../../core/domain/tz';
import { claimableFor, dailyCapFor } from '../../../core/domain/coins';
import { scheduleFor } from '../../../core/domain/day-schedule';

export interface TodayState {
  day: string; // día LOCAL del usuario
  programados: number;
  cumplidos: number;
  cap: number; // techo del día según los eventos programados
  cobrable: number; // lo que se acreditaría si reclamara ahora
  cobrado: boolean; // ¿ya reclamó hoy?
}

export interface CoinsState {
  balances: CoinBalances;
  today: TodayState;
}

// Motivo del movimiento en el libro mayor. Constante y no string suelto: es lo que
// se va a filtrar cuando haya que auditar de dónde salió el saldo de alguien.
export const REASON_DAILY_CLAIM = 'daily_claim';

// Resuelve el estado del día para un usuario: qué tenía programado, cuánto cumplió,
// cuánto puede cobrar y si ya cobró.
//
// El día es SIEMPRE el local del usuario (`localNow(tz).day`), nunca `todayKey()`,
// que usa la hora del servidor. Alguien en Tokio que marca a las 08:00 tiene que
// cobrar por SU día, no por el del servidor en Costa Rica.
@Injectable()
export class GetCoinsUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly prisma: PrismaService,
    private readonly listItems: ListItemsUseCase,
    private readonly listCompletions: ListCompletionsUseCase,
  ) {}

  async execute(userId: string): Promise<CoinsState> {
    const [balances, today] = await Promise.all([
      this.repo.balances(userId),
      this.today(userId),
    ]);
    return { balances, today };
  }

  async today(userId: string): Promise<TodayState> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    const day = localNow(user?.timezone ?? 'UTC').day;

    const [items, completions] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
    ]);

    const { programados, cumplidos } = scheduleFor(items, day, completions);
    const cobrado = await this.repo.hasEntry(userId, dailyKey(day));

    return {
      day,
      programados,
      cumplidos,
      cap: dailyCapFor(programados),
      cobrable: cobrado ? 0 : claimableFor(programados, cumplidos),
      cobrado,
    };
  }
}

// Acredita las geckcoin del día.
//
// La moneda va HARDCODEADA a geckcoin y no se toma de ningún input: geckcoin se gana,
// gcoin se compra. Ningún endpoint de este módulo acepta una moneda del cliente — es
// una de las capas que protegen contra el typo que movería dinero real.
@Injectable()
export class ClaimDailyUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly getCoins: GetCoinsUseCase,
  ) {}

  async execute(userId: string): Promise<CoinsState> {
    const antes = await this.getCoins.today(userId);

    // Nada que cobrar (ya cobró, o no cumplió nada, o no tenía nada programado).
    if (antes.cobrable <= 0) {
      return { balances: await this.repo.balances(userId), today: antes };
    }

    const { balances } = await this.repo.credit({
      userId,
      currency: Currency.geckcoin,
      delta: antes.cobrable,
      reason: REASON_DAILY_CLAIM,
      idempotencyKey: dailyKey(antes.day),
      // Se guarda el contexto con el que se calculó el pago: sin esto, un reclamo de
      // hace tres meses es un número sin forma de auditar de dónde salió.
      meta: {
        programados: antes.programados,
        cumplidos: antes.cumplidos,
        cap: antes.cap,
      },
    });

    return {
      balances,
      today: { ...antes, cobrable: 0, cobrado: true },
    };
  }
}

// Clave de idempotencia del reclamo diario. Una por usuario y día local.
export function dailyKey(day: string): string {
  return `daily:${day}`;
}

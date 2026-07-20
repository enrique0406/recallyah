import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Currency } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { COINS_REPOSITORY, type CoinsRepository } from '../domain/coins.repository.port';
import type { CoinBalances } from '../domain/coins.repository.port';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { localNow } from '../../../core/domain/tz';
import { claimableFor, dailyCapFor } from '../../../core/domain/coins';
import { scheduleFor } from '../../../core/domain/day-schedule';

// Estado del día PENDIENTE de cobro. Siempre un día CERRADO: nunca el de hoy.
export interface PendingDay {
  /** Día cerrado pendiente, o null si no hay nada que mostrar. */
  day: string | null;
  programados: number;
  cumplidos: number;
  cap: number;
  /** Lo que se acreditaría al aceptar. 0 si ya se cobró. */
  cobrable: number;
  cobrado: boolean;
  /** ¿Se puede duplicar con anuncio? Requiere haber cobrado y no haber duplicado. */
  puedeDuplicar: boolean;
}

export interface CoinsState {
  balances: CoinBalances;
  pending: PendingDay;
}

// Motivos del movimiento en el libro mayor. Constantes y no strings sueltos: son lo
// que se va a filtrar el día que haya que auditar de dónde salió el saldo de alguien.
export const REASON_DAILY_CLAIM = 'daily_claim';
export const REASON_AD_BONUS = 'ad_bonus';

const SIN_PENDIENTE: PendingDay = {
  day: null,
  programados: 0,
  cumplidos: 0,
  cap: 0,
  cobrable: 0,
  cobrado: false,
  puedeDuplicar: false,
};

// Resuelve qué día cerrado tiene el usuario pendiente de cobrar.
//
// Regla de producto: se cobra el ÚLTIMO día con actividad, y solo ese. Si alguien se
// desconecta una semana, al volver cobra lo de su último día y nada más — los días de
// antes no se acumulan. Por eso, una vez cobrado ese día, NO se ofrece el anterior:
// hacerlo sería acumular por la puerta de atrás.
//
// El día NUNCA es hoy: el día tiene que estar cerrado para saber cuánto se cumplió.
// Y "hoy" es el día LOCAL del usuario (localNow(tz).day), no `todayKey()`, que usa la
// hora del servidor.
@Injectable()
export class GetCoinsUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly prisma: PrismaService,
    private readonly listItems: ListItemsUseCase,
    private readonly listCompletions: ListCompletionsUseCase,
    private readonly config: ConfigService,
  ) {}

  async execute(userId: string): Promise<CoinsState> {
    const [balances, pending] = await Promise.all([
      this.repo.balances(userId),
      this.pending(userId),
    ]);
    return { balances, pending };
  }

  async pending(userId: string): Promise<PendingDay> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    const hoy = localNow(user?.timezone ?? 'UTC').day;

    const [items, completions] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
    ]);

    // Último día CERRADO con actividad. Las claves son "YYYY-MM-DD", así que el
    // orden lexicográfico ES el cronológico y alcanza con comparar strings.
    const ultimo = completions.reduce<string | null>(
      (max, c) => (c.day < hoy && (max === null || c.day > max) ? c.day : max),
      null,
    );
    if (!ultimo) return { ...SIN_PENDIENTE };

    const { programados, cumplidos } = scheduleFor(items, ultimo, completions);
    const [cobrado, duplicado] = await Promise.all([
      this.repo.hasEntry(userId, dailyKey(ultimo)),
      this.repo.hasEntry(userId, adKey(ultimo)),
    ]);

    return {
      day: ultimo,
      programados,
      cumplidos,
      cap: dailyCapFor(programados),
      cobrable: cobrado ? 0 : claimableFor(programados, cumplidos),
      cobrado,
      // Duplicar exige haber cobrado primero: el x2 duplica lo cobrado, no lo
      // reemplaza. Y detrás de la bandera, para no regalar monedas mientras el
      // anuncio real no exista.
      puedeDuplicar: this.adsEnabled() && cobrado && !duplicado && claimableFor(programados, cumplidos) > 0,
    };
  }

  // Bandera de anuncios. Apagada salvo que valga exactamente 'true' o '1': cualquier
  // otra cosa (vacío, texto raro, ausente) la deja apagada. Un flag que decide si se
  // regalan monedas no puede prenderse por accidente con un valor mal escrito.
  adsEnabled(): boolean {
    const raw = (this.config.get<string>('ADS_ENABLED') ?? '').trim().toLowerCase();
    return raw === 'true' || raw === '1';
  }
}

// Acredita las geckcoin del día cerrado.
//
// La moneda va HARDCODEADA a geckcoin y no se toma de ningún input: geckcoin se gana,
// gcoin se compra. Ningún endpoint de este módulo acepta una moneda del cliente.
@Injectable()
export class ClaimDailyUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly getCoins: GetCoinsUseCase,
  ) {}

  async execute(userId: string): Promise<CoinsState> {
    const antes = await this.getCoins.pending(userId);

    if (!antes.day || antes.cobrable <= 0) {
      return { balances: await this.repo.balances(userId), pending: antes };
    }

    const { balances } = await this.repo.credit({
      userId,
      currency: Currency.geckcoin,
      delta: antes.cobrable,
      reason: REASON_DAILY_CLAIM,
      idempotencyKey: dailyKey(antes.day),
      // Contexto con el que se calculó el pago: sin esto, un cobro de hace tres
      // meses es un número sin forma de auditar de dónde salió.
      meta: { programados: antes.programados, cumplidos: antes.cumplidos, cap: antes.cap },
    });

    const cobrado = { ...antes, cobrable: 0, cobrado: true };
    return {
      balances,
      pending: { ...cobrado, puedeDuplicar: this.getCoins.adsEnabled() },
    };
  }
}

// Duplica lo cobrado del día tras ver un anuncio (x2).
//
// Acredita OTRA VEZ el mismo monto, con su propia clave (`ad:<día>`): así el libro
// mayor deja ver por separado lo que se ganó cumpliendo y lo que se ganó mirando un
// anuncio, que es exactamente lo que va a haber que auditar cuando haya plata real.
//
// Solo geckcoin. El x2 NUNCA toca puntos, fases ni gcoin.
@Injectable()
export class DoubleWithAdUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly getCoins: GetCoinsUseCase,
  ) {}

  async execute(userId: string): Promise<CoinsState> {
    if (!this.getCoins.adsEnabled()) {
      // No es un 404 a propósito: que el cliente sepa que el camino existe pero
      // está apagado, en vez de creer que se equivocó de URL.
      throw new ForbiddenException('Los anuncios no están habilitados.');
    }

    const antes = await this.getCoins.pending(userId);
    if (!antes.day || !antes.cobrado) {
      throw new ForbiddenException('Primero hay que aceptar las monedas del día.');
    }

    // El monto se RECALCULA del día, no se recibe del cliente. Si viniera del
    // cliente, "ver un anuncio" podría valer lo que el cliente dijera.
    const monto = claimableFor(antes.programados, antes.cumplidos);
    if (monto <= 0) {
      return { balances: await this.repo.balances(userId), pending: antes };
    }

    const { balances } = await this.repo.credit({
      userId,
      currency: Currency.geckcoin,
      delta: monto,
      reason: REASON_AD_BONUS,
      idempotencyKey: adKey(antes.day),
      meta: { programados: antes.programados, cumplidos: antes.cumplidos, cap: antes.cap },
    });

    return { balances, pending: { ...antes, puedeDuplicar: false } };
  }
}

// Claves de idempotencia. Una por usuario y día local, separadas por concepto: el
// cobro normal y el x2 del anuncio son dos movimientos distintos del mismo día.
export function dailyKey(day: string): string {
  return `daily:${day}`;
}
export function adKey(day: string): string {
  return `ad:${day}`;
}

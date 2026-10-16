import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Currency } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { COINS_REPOSITORY, type CoinsRepository } from '../domain/coins.repository.port';
import type { CoinBalances } from '../domain/coins.repository.port';
import { ListItemsUseCase } from '../../items/application/use-cases/item.use-cases';
import { ListCompletionsUseCase } from '../../completions/application/use-cases/completion.use-cases';
import { localNow } from '../../../core/domain/tz';
import { AD_REWARD_GECKCOIN, claimableFor, dailyCapFor } from '../../../core/domain/coins';
import { prevDayKey, scheduleFor } from '../../../core/domain/day-schedule';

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
  /**
   * ¿Los anuncios están habilitados en el servidor (ADS_ENABLED)?
   *
   * Distinto de `puedeDuplicar`, que además exige tener el día YA cobrado. El
   * cliente móvil ofrece el x2 ANTES de cobrar —un solo toque que hace anuncio,
   * cobro y bonus encadenados— y para eso necesita saber si la bandera está
   * prendida sin que `cobrado` sea todavía true.
   */
  adsHabilitados: boolean;
}

export interface CoinsState {
  balances: CoinBalances;
  pending: PendingDay;
}

// Motivos del movimiento en el libro mayor. Constantes y no strings sueltos: son lo
// que se va a filtrar el día que haya que auditar de dónde salió el saldo de alguien.
export const REASON_DAILY_CLAIM = 'daily_claim';
/** Primer día en que las geckoins entran al completar (ver CompletionCoinsService). */
export const INSTANT_COINS_START = '2026-10-15';
export const REASON_AD_BONUS = 'ad_bonus';
export const REASON_AD_REWARD = 'ad_reward';

const SIN_PENDIENTE: PendingDay = {
  day: null,
  programados: 0,
  cumplidos: 0,
  cap: 0,
  cobrable: 0,
  cobrado: false,
  puedeDuplicar: false,
  adsHabilitados: false,
};

// Resuelve el día pendiente de cobrar: SIEMPRE AYER, nunca otro.
//
// Regla de producto: lo que cumpliste el martes se recoge el miércoles. Si entrás el
// jueves, lo del martes ya no está — solo vas a ver lo del miércoles. El SALDO sí se
// acumula para siempre; lo que no se acumula son los cobros pendientes.
//
// Por eso se mira exactamente ayer y no "el último día con actividad": con lo segundo,
// alguien que completó hace un mes y vuelve hoy cobraría ese día viejo, que es justo
// lo que la regla descarta.
//
// Y nunca hoy: el día tiene que estar cerrado para saber cuánto se cumplió. "Hoy" es
// el día LOCAL del usuario (localNow(tz).day), no `todayKey()`, que usa la hora del
// servidor.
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
    const ayer = prevDayKey(hoy);
    // Desde INSTANT_COINS_START las monedas entran al completar (Oscar, 15 oct):
    // ya no hay cobro del día siguiente, para no pagar dos veces lo mismo.
    if (ayer >= INSTANT_COINS_START) return { ...SIN_PENDIENTE, adsHabilitados: this.adsEnabled() };

    const [items, completions] = await Promise.all([
      this.listItems.execute(userId),
      this.listCompletions.execute(userId),
    ]);

    const { programados, cumplidos } = scheduleFor(items, ayer, completions);
    // Sin nada programado ayer no hay tarjeta que mostrar. Ojo: "cumplidos 0 con
    // programados > 0" SÍ se muestra — es un día fallado, y verlo en cero es parte
    // del mensaje. Lo que no tiene sentido es una tarjeta de un día vacío.
    if (programados === 0) {
      // SIN_PENDIENTE hardcodea adsHabilitados=false. Si no lo pisamos, un
      // usuario sin tarjeta de ayer "apaga" los anuncios en el cliente aunque
      // ADS_ENABLED esté prendido en el VPS.
      return { ...SIN_PENDIENTE, adsHabilitados: this.adsEnabled() };
    }

    const [cobrado, duplicado] = await Promise.all([
      this.repo.hasEntry(userId, dailyKey(ayer)),
      this.repo.hasEntry(userId, adKey(ayer)),
    ]);

    return {
      day: ayer,
      programados,
      cumplidos,
      cap: dailyCapFor(programados),
      cobrable: cobrado ? 0 : claimableFor(programados, cumplidos),
      cobrado,
      // Duplicar exige haber cobrado primero: el x2 duplica lo cobrado, no lo
      // reemplaza. Y detrás de la bandera, para no regalar monedas mientras el
      // anuncio real no exista.
      puedeDuplicar: this.adsEnabled() && cobrado && !duplicado && claimableFor(programados, cumplidos) > 0,
      adsHabilitados: this.adsEnabled(),
    };
  }

  // Bandera de anuncios. Apagada salvo que valga exactamente 'true' o '1': cualquier
  // otra cosa (vacío, texto raro, ausente) la deja apagada. Un flag que decide si se
  // regalan monedas no puede prenderse por accidente con un valor mal escrito.
  adsEnabled(): boolean {
    const raw = (this.config.get<string>('ADS_ENABLED') ?? '').trim().toLowerCase();
    return raw === 'true' || raw === '1';
  }

  /** Día LOCAL de hoy del usuario (YYYY-MM-DD). Va en el meta del rewarded para auditar. */
  async localDay(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true },
    });
    return localNow(user?.timezone ?? 'UTC').day;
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
      pending: { ...cobrado, puedeDuplicar: this.getCoins.adsEnabled(), adsHabilitados: this.getCoins.adsEnabled() },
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

// UUID o token corto del cliente. Un visionado = una clave; el reintento del
// MISMO anuncio no acredita dos veces. Sin id válido el servidor genera uno
// (cada POST cuenta como anuncio nuevo).
const WATCH_ID_RE = /^[A-Za-z0-9_-]{8,80}$/;

export function adRewardKey(watchId: string): string {
  return `ad-reward:${watchId}`;
}

export function resolveAdWatchId(raw?: string): string {
  if (typeof raw === 'string' && WATCH_ID_RE.test(raw)) return raw;
  return crypto.randomUUID();
}

// Rewarded de la tienda: +AD_REWARD_GECKCOIN geckcoin por CADA anuncio visto.
// Sin tope diario: la gente puede farmear viendo uno detrás de otro. Distinto
// del ×2 (`ad-bonus`), que sigue siendo una vez por día cerrado. Confía en el
// cliente igual que el ×2 (falta SSV de AdMob); la defensa es ADS_ENABLED +
// idempotencia por visionado (`watchId`).
@Injectable()
export class ClaimAdRewardUseCase {
  constructor(
    @Inject(COINS_REPOSITORY) private readonly repo: CoinsRepository,
    private readonly getCoins: GetCoinsUseCase,
  ) {}

  async execute(userId: string, watchId?: string): Promise<CoinsState> {
    if (!this.getCoins.adsEnabled()) {
      throw new ForbiddenException('Los anuncios no están habilitados.');
    }

    const day = await this.getCoins.localDay(userId);
    const id = resolveAdWatchId(watchId);
    const { balances } = await this.repo.credit({
      userId,
      currency: Currency.geckcoin,
      delta: AD_REWARD_GECKCOIN,
      reason: REASON_AD_REWARD,
      idempotencyKey: adRewardKey(id),
      meta: { day, amount: AD_REWARD_GECKCOIN, watchId: id },
    });
    const pending = await this.getCoins.pending(userId);
    return { balances, pending };
  }
}

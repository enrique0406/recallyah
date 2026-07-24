import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { Currency, GeckoType } from '@prisma/client';
import {
  GECKO_PRICES,
  GECKO_TYPES,
  geckoPrice,
  type GeckoCurrency,
} from '../../../core/domain/geckos-catalog';
import {
  COINS_REPOSITORY,
  type CoinBalances,
  type CoinsRepository,
} from '../../coins/domain/coins.repository.port';
import { GECKOS_REPOSITORY, type GeckosRepository } from '../domain/geckos.repository.port';

export interface GeckosState {
  /** Geckos ya COMPRADOS (los desbloqueados por progreso los deriva el cliente). */
  owned: GeckoType[];
  prices: typeof GECKO_PRICES;
  balances: CoinBalances;
}

// Vitrina de personajes: qué compraste, el precio (mismo para los tres) y saldos.
@Injectable()
export class GetGeckosUseCase {
  constructor(
    @Inject(GECKOS_REPOSITORY) private readonly repo: GeckosRepository,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  async execute(userId: string): Promise<GeckosState> {
    const [owned, balances] = await Promise.all([
      this.repo.owned(userId),
      this.coins.balances(userId),
    ]);
    return { owned, prices: GECKO_PRICES, balances };
  }
}

// Compra un gecko. El cliente manda tipo + moneda; el precio lo pone el catálogo.
@Injectable()
export class BuyGeckoUseCase {
  constructor(@Inject(GECKOS_REPOSITORY) private readonly repo: GeckosRepository) {}

  async execute(userId: string, type: GeckoType, currency: GeckoCurrency): Promise<GeckosState> {
    if (!GECKO_TYPES.includes(type)) {
      throw new BadRequestException({ code: 'unknown-gecko', message: 'Ese personaje no existe.' });
    }

    const price = geckoPrice(currency);
    const cur = currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin;
    const r = await this.repo.buy({ userId, type, price, currency: cur });

    if (!r.ok) {
      if (r.reason === 'insufficient') {
        throw new ConflictException({
          code: 'insufficient',
          message: 'No te alcanzan las monedas para eso.',
        });
      }
      throw new ConflictException({ code: 'already-owned', message: 'Ya tenés ese personaje.' });
    }

    return { owned: r.owned, prices: GECKO_PRICES, balances: r.balances };
  }
}

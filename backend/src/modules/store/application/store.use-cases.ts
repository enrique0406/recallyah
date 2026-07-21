import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { Currency } from '@prisma/client';
import {
  CATALOG,
  catalogItem,
  type CatalogItem,
} from '../../../core/domain/tag-catalog';
import {
  COINS_REPOSITORY,
  type CoinBalances,
  type CoinsRepository,
} from '../../coins/domain/coins.repository.port';
import { STORE_REPOSITORY, type StoreRepository } from '../domain/store.repository.port';

export interface StoreState {
  catalog: readonly CatalogItem[];
  ownedSkus: string[];
  balances: CoinBalances;
}

// Vitrina: el catálogo entero, qué tenés y con cuánto contás.
//
// El catálogo se manda COMPLETO, incluidos los que ya compraste: la tienda tiene
// que poder mostrarlos como "ya es tuyo" en vez de esconderlos, que se lee como
// si el ítem hubiera desaparecido.
@Injectable()
export class GetStoreUseCase {
  constructor(
    @Inject(STORE_REPOSITORY) private readonly repo: StoreRepository,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  async execute(userId: string): Promise<StoreState> {
    const [ownedSkus, balances] = await Promise.all([
      this.repo.ownedSkus(userId),
      this.coins.balances(userId),
    ]);
    return { catalog: CATALOG, ownedSkus, balances };
  }
}

// Compra un SKU del catálogo.
//
// El cliente manda SOLO el sku. Precio y moneda salen del catálogo del servidor:
// si vinieran del cliente, cualquiera compraría por 0.
@Injectable()
export class BuyItemUseCase {
  constructor(
    @Inject(STORE_REPOSITORY) private readonly repo: StoreRepository,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  async execute(userId: string, sku: string): Promise<StoreState> {
    const item = catalogItem(sku);
    if (!item) {
      throw new BadRequestException({ code: 'unknown-sku', message: 'Ese artículo no existe.' });
    }

    const resultado = await this.repo.purchase({
      userId,
      sku,
      price: item.price,
      currency: item.currency === 'gcoin' ? Currency.gcoin : Currency.geckcoin,
    });

    if (!resultado.ok) {
      // Códigos tipados, no texto: la UI decide si manda a ganar monedas o a
      // usar lo que ya tiene.
      if (resultado.reason === 'insufficient') {
        throw new ConflictException({
          code: 'insufficient',
          message: 'No te alcanzan las monedas para eso.',
        });
      }
      throw new ConflictException({
        code: 'already-owned',
        message: 'Ya tenés ese artículo.',
      });
    }

    return {
      catalog: CATALOG,
      ownedSkus: resultado.ownedSkus,
      balances: resultado.balances,
    };
  }
}

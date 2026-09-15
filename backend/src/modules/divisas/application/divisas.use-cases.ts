import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Currency } from '@prisma/client';
import {
  CONVERSION_PACKS,
  IAP_GCOIN_PACKS,
  conversionPack,
  iapGcoinPackByProduct,
} from '../../../core/domain/divisas-catalog';
import {
  COINS_REPOSITORY,
  type CoinsRepository,
} from '../../coins/domain/coins.repository.port';
import {
  DIVISAS_REPOSITORY,
  type DivisasRepository,
} from '../domain/divisas.repository.port';
import {
  GCOIN_IAP_VERIFIER,
  type GcoinIapReceipt,
  type GcoinIapVerifier,
} from '../domain/gcoin-iap.verifier.port';

// Vitrina de divisas: saldos + los dos catálogos (packs IAP de gcoin y packs de
// cambio). Los catálogos son constantes de código; el cliente solo elige un id.
@Injectable()
export class GetDivisasUseCase {
  constructor(@Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository) {}

  async execute(userId: string) {
    const balances = await this.coins.balances(userId);
    return { balances, iapPacks: IAP_GCOIN_PACKS, conversionPacks: CONVERSION_PACKS };
  }
}

// Cambio gcoin → geckcoin. El servidor resuelve gcoinCost/geckcoinOut desde el
// catálogo — el cliente NUNCA manda montos ni la dirección.
@Injectable()
export class ConvertUseCase {
  constructor(@Inject(DIVISAS_REPOSITORY) private readonly repo: DivisasRepository) {}

  async execute(userId: string, packId: string, clientKey: string) {
    const pack = conversionPack(packId);
    if (!pack) {
      throw new BadRequestException({ code: 'unknown-pack', message: 'Ese pack de cambio no existe.' });
    }

    const r = await this.repo.convert({
      userId,
      clientKey,
      gcoinCost: pack.gcoinCost,
      geckcoinOut: pack.geckcoinOut,
    });

    if (!r.ok && r.reason === 'insufficient') {
      throw new ConflictException({ code: 'insufficient', message: 'No te alcanzan las gcoin para ese cambio.' });
    }
    // `duplicate` = el reintento de un cambio ya hecho: idempotente, devolvemos el
    // saldo tal como quedó (no es un error del usuario).
    return { balances: r.balances, pack };
  }
}

// Compra de gcoin por plata real (IAP consumible). El webhook de RevenueCat es
// el camino principal; este pull (`POST /divisas/buy-gcoin`) es el respaldo
// cuando el cliente acaba de pagar y no quiere esperar el webhook (sandbox de
// Apple incluido).
//
// Barrera: hace falta IAP_GCOIN_ENABLED=true/1 O una REVENUECAT_SECRET_KEY.
// Sin secret el verificador igual lanza. Off total solo si no hay ni flag ni key.
@Injectable()
export class BuyGcoinUseCase {
  constructor(
    @Inject(GCOIN_IAP_VERIFIER) private readonly verifier: GcoinIapVerifier,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  private get enabled(): boolean {
    const flag = (process.env.IAP_GCOIN_ENABLED ?? '').trim().toLowerCase();
    if (flag === '1' || flag === 'true') return true;
    return Boolean(process.env.REVENUECAT_SECRET_KEY?.trim());
  }

  async execute(userId: string, receipt: GcoinIapReceipt) {
    if (!this.enabled) {
      throw new ForbiddenException({ code: 'iap-disabled', message: 'La compra de gcoin todavía no está disponible.' });
    }

    const { transactionId, productId } = await this.verifier.verify(receipt);

    const pack = iapGcoinPackByProduct(productId);
    if (!pack) {
      // El recibo verificó pero el producto no está en el catálogo: no acreditamos
      // a ciegas. Es un desajuste de configuración, no una compra válida.
      throw new BadRequestException({ code: 'unknown-product', message: 'Producto de gcoin desconocido.' });
    }

    const { balances } = await this.coins.credit({
      userId,
      currency: Currency.gcoin,
      delta: pack.gcoin,
      reason: 'gcoin_iap',
      idempotencyKey: `purchase:${transactionId}`,
      meta: { productId, packId: pack.id, transactionId },
    });

    return { balances, pack };
  }
}

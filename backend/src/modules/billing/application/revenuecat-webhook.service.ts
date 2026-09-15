import { Inject, Injectable, Logger } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  COINS_REPOSITORY,
  type CoinsRepository,
} from '../../coins/domain/coins.repository.port';
import { iapGcoinPackByProduct } from '../../../core/domain/divisas-catalog';
import { BillingService } from './billing.service';
import {
  PRO_PRODUCT_ID,
  type StoreSubscription,
  type SubscriptionStatus,
} from '../domain/subscription.types';
import {
  candidateUserIds,
  isProEntitlementEvent,
  isRefundEvent,
  mapEventToSubscriptionStatus,
  purchaseTokenOf,
  storeToPlatform,
  transactionIdOf,
  type RevenueCatEvent,
  type RevenueCatWebhookBody,
} from '../domain/revenuecat-event.types';

// Orquestador del webhook de RevenueCat. NO reimplementa nada de BillingService:
//   · Pro   → construye un StoreSubscription desde el evento y llama
//             `billing.applySubscription()` (upsert + refreshUserPlan + syncPlan).
//   · GCoins → resuelve el pack por product_id y llama `coins.credit()`
//             (única vía de escritura de la economía, idempotente por su ledger).
//
// Idempotente por `event.id` (tabla `webhook_events`): RevenueCat reintenta el
// mismo evento hasta 5 veces si no recibe 2xx.
//
// REEMBOLSOS: RevenueCat NO manda un evento `REFUND`. Un reembolso es un
// `CANCELLATION` con `cancel_reason = 'CUSTOMER_SUPPORT'` (ver `isRefundEvent`).
// `REFUND_REVERSED` deshace un reembolso (Apple puede revertirlo).
@Injectable()
export class RevenueCatWebhookService {
  private readonly log = new Logger('RevenueCatWebhook');

  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    @Inject(COINS_REPOSITORY) private readonly coins: CoinsRepository,
  ) {}

  /**
   * Procesa un evento del webhook. Idempotente por `event.id`.
   *
   * Los casos "no hay nada que hacer" (usuario no encontrado, evento sin mapeo,
   * tienda no soportada) LOGUEAN y devuelven — el controller responde 200 y
   * RevenueCat no reintenta. Solo un fallo REAL (DB caída) se propaga: ahí sí
   * queremos que RevenueCat reintente, y la marca de dedupe se suelta para que
   * el reintento procese limpio.
   *
   * SANDBOX se procesa también en producción: TestFlight / Apple Sandbox mandan
   * environment=SANDBOX contra este mismo API. Ignorarlos deja el pago de Apple
   * hecho y las gcoin sin acreditar.
   */
  async handle(body: RevenueCatWebhookBody | undefined): Promise<void> {
    const ev = body?.event;
    if (!ev || typeof ev.id !== 'string' || typeof ev.type !== 'string') {
      this.log.warn('webhook de RevenueCat sin event.id/type — ignorado');
      return;
    }

    if (!(await this.markSeen(ev))) {
      this.log.log(`evento ${ev.id} (${ev.type}) ya procesado — skip`);
      return;
    }

    try {
      const userId = await this.dispatch(ev);
      // Enriquecemos la fila de auditoría con el usuario ya resuelto (si lo hubo).
      if (userId) {
        await this.prisma.webhookEvent
          .update({ where: { id: ev.id }, data: { userId } })
          .catch(() => undefined);
      }
    } catch (e) {
      // Falló DESPUÉS de marcar el evento: soltamos la marca para que el reintento
      // de RevenueCat lo vuelva a procesar desde cero.
      await this.prisma.webhookEvent
        .delete({ where: { id: ev.id } })
        .catch(() => undefined);
      throw e;
    }
  }

  /**
   * `true` = primera vez que vemos este evento; `false` = duplicado.
   *
   * El INSERT guarda además los campos crudos del evento (auditoría). La
   * idempotencia la da la PK `id`: el segundo intento choca con P2002.
   */
  private async markSeen(ev: RevenueCatEvent): Promise<boolean> {
    try {
      await this.prisma.webhookEvent.create({ data: eventToRow(ev) });
      return true;
    } catch (e) {
      if (isUniqueViolation(e)) return false;
      throw e;
    }
  }

  /** Devuelve el `User.id` resuelto (para la fila de auditoría), o `null`. */
  private async dispatch(ev: RevenueCatEvent): Promise<string | null> {
    if (ev.type === 'TEST') {
      this.log.log('evento TEST de RevenueCat — recibido OK');
      return null;
    }

    if (ev.environment === 'SANDBOX') {
      this.log.log(`evento SANDBOX ${ev.type} (${ev.id}) — se acredita (TestFlight / sandbox)`);
    }

    const userId = await this.resolveUserId(ev);
    if (!userId) {
      this.log.warn(
        `webhook RevenueCat sin usuario: type=${ev.type} app_user_id=${ev.app_user_id ?? '—'}`,
      );
      return null;
    }

    const esPro = isProEntitlementEvent(ev);

    switch (ev.type) {
      case 'NON_RENEWING_PURCHASE':
        await this.creditGcoins(userId, ev);
        return userId;

      case 'CANCELLATION':
        if (isRefundEvent(ev)) {
          // Reembolso real (cancel_reason CUSTOMER_SUPPORT / price negativo).
          if (esPro) await this.applyPro(userId, ev, 'refunded');
          else await this.refundGcoins(userId, ev);
        } else {
          // Baja voluntaria: auto-renovación apagada, SIGUE siendo Pro hasta
          // expiration_at_ms (grantsPro lo respeta). No aplica a consumibles.
          if (esPro) await this.applyPro(userId, ev, 'canceled');
          else
            this.log.log(
              `CANCELLATION no-reembolso sin entitlement 'pro' — ignorado (${ev.id})`,
            );
        }
        return userId;

      case 'REFUND_REVERSED':
        // Se revirtió un reembolso: restauramos lo que corresponda.
        if (esPro) await this.applyPro(userId, ev, 'active');
        else await this.reverseGcoinRefund(userId, ev);
        return userId;
    }

    // Resto: ciclo de vida de la suscripción. Sin el entitlement `pro` no es
    // asunto nuestro (no se decide por product_id).
    if (!esPro) {
      this.log.log(`evento ${ev.type} sin entitlement 'pro' — ignorado (${ev.id})`);
      return userId;
    }
    const status = mapEventToSubscriptionStatus(ev);
    if (!status) {
      this.log.log(`evento ${ev.type} sin mapeo de estado — ignorado (${ev.id})`);
      return userId;
    }
    await this.applyPro(userId, ev, status);
    return userId;
  }

  private async resolveUserId(ev: RevenueCatEvent): Promise<string | null> {
    for (const id of candidateUserIds(ev)) {
      const u = await this.prisma.user.findUnique({
        where: { id },
        select: { id: true },
      });
      if (u) return u.id;
    }
    return null;
  }

  private async applyPro(
    userId: string,
    ev: RevenueCatEvent,
    status: SubscriptionStatus,
  ): Promise<void> {
    const platform = storeToPlatform(ev.store);
    if (!platform) {
      this.log.warn(`store no soportado (${ev.store ?? '—'}) — evento ${ev.type} ignorado`);
      return;
    }
    const sub: StoreSubscription = {
      platform,
      productId: ev.product_id ?? PRO_PRODUCT_ID,
      transactionId: transactionIdOf(ev),
      purchaseToken: purchaseTokenOf(ev),
      status,
      expiresAt: ev.expiration_at_ms ? new Date(ev.expiration_at_ms) : null,
      autoRenewing: status === 'active',
    };
    // Reutiliza TODO el pipeline de BillingService: upsert por transactionId +
    // refreshUserPlan (recalcula isPro/proSource, respeta proSource='grant') +
    // PlanService.syncPlan (congela/descongela items).
    await this.billing.applySubscription(userId, sub);
    this.log.log(`Pro ${ev.type} → ${status} (${userId})`);
  }

  private async creditGcoins(userId: string, ev: RevenueCatEvent): Promise<void> {
    const pack = ev.product_id ? iapGcoinPackByProduct(ev.product_id) : undefined;
    if (!pack) {
      this.log.warn(
        `NON_RENEWING_PURCHASE con product_id desconocido: ${ev.product_id ?? '—'}`,
      );
      return;
    }
    const txId = transactionIdOf(ev);
    const { applied, balances } = await this.coins.credit({
      userId,
      currency: Currency.gcoin,
      delta: pack.gcoin,
      reason: 'gcoin_iap',
      idempotencyKey: `purchase:${txId}`,
      meta: {
        productId: pack.productId,
        packId: pack.id,
        transactionId: txId,
        source: 'revenuecat-webhook',
      },
    });
    this.log.log(
      applied
        ? `GCoins +${pack.gcoin} (${pack.productId}) → ${userId} [saldo ${balances.gcoin}]`
        : `GCoins ${pack.productId} ya acreditado (purchase:${txId}) — skip`,
    );
  }

  /**
   * Reembolso de un pack de gcoin: debita EXACTAMENTE lo que se acreditó en su
   * día (el `delta` real del movimiento `purchase:<tx>`), no lo que diga el
   * catálogo hoy. Si no hay compra previa acreditada, no hay nada que revertir.
   */
  private async refundGcoins(userId: string, ev: RevenueCatEvent): Promise<void> {
    const txId = transactionIdOf(ev);
    const original = await this.coins.entryDelta(userId, `purchase:${txId}`);
    if (original === null || original <= 0) {
      this.log.warn(
        `refund de gcoin sin compra previa acreditada (purchase:${txId}) — nada que revertir`,
      );
      return;
    }
    const { applied, balances } = await this.coins.credit({
      userId,
      currency: Currency.gcoin,
      delta: -original,
      reason: 'gcoin_refund',
      // Clave propia: NO choca con `purchase:<txId>` (así el débito entra) y es
      // idempotente entre sí (un reembolso reenviado no debita dos veces). El
      // saldo puede quedar negativo si el usuario ya gastó las gcoin — es
      // correcto: el libro manda, y le devolvieron la plata.
      idempotencyKey: `refund:${txId}`,
      meta: {
        productId: ev.product_id ?? null,
        transactionId: txId,
        originalDelta: original,
        source: 'revenuecat-webhook',
      },
    });
    this.log.log(
      applied
        ? `GCoins refund -${original} → ${userId} [saldo ${balances.gcoin}]`
        : `GCoins refund ya aplicado (refund:${txId}) — skip`,
    );
  }

  /**
   * `REFUND_REVERSED` de un pack de gcoin: se revirtió el reembolso, así que
   * re-acreditamos exactamente lo que se había debitado (`refund:<tx>`). Solo si
   * ese débito existe de verdad.
   */
  private async reverseGcoinRefund(userId: string, ev: RevenueCatEvent): Promise<void> {
    const txId = transactionIdOf(ev);
    const refunded = await this.coins.entryDelta(userId, `refund:${txId}`);
    if (refunded === null || refunded >= 0) {
      this.log.warn(
        `REFUND_REVERSED de gcoin sin reembolso previo (refund:${txId}) — nada que restaurar`,
      );
      return;
    }
    const { applied, balances } = await this.coins.credit({
      userId,
      currency: Currency.gcoin,
      delta: -refunded, // `refunded` es negativo → esto re-acredita
      reason: 'gcoin_refund_reversed',
      idempotencyKey: `refund_reversed:${txId}`,
      meta: {
        productId: ev.product_id ?? null,
        transactionId: txId,
        restoredDelta: -refunded,
        source: 'revenuecat-webhook',
      },
    });
    this.log.log(
      applied
        ? `GCoins refund revertido +${-refunded} → ${userId} [saldo ${balances.gcoin}]`
        : `GCoins refund-reversed ya aplicado (refund_reversed:${txId}) — skip`,
    );
  }
}

/** Campos del evento que persistimos para auditoría (crudos, sin resolver). */
function eventToRow(ev: RevenueCatEvent): Prisma.WebhookEventCreateInput {
  const entitlementIds = Array.isArray(ev.entitlement_ids)
    ? (ev.entitlement_ids as string[])
    : undefined;
  return {
    id: ev.id as string,
    provider: 'revenuecat',
    type: ev.type as string,
    appUserId: ev.app_user_id ?? null,
    store: ev.store ?? null,
    environment: ev.environment ?? null,
    productId: ev.product_id ?? null,
    transactionId: ev.transaction_id ?? null,
    originalTransactionId: ev.original_transaction_id ?? null,
    entitlementIds,
    priceUsd: typeof ev.price === 'number' ? ev.price : null,
    currency: ev.currency ?? null,
    cancelReason: ev.cancel_reason ?? null,
    eventAt: ev.event_timestamp_ms ? new Date(ev.event_timestamp_ms) : null,
    expiresAt: ev.expiration_at_ms ? new Date(ev.expiration_at_ms) : null,
  };
}

/** P2002 = violación de restricción única (Prisma). Mismo criterio que el repo de monedas. */
function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

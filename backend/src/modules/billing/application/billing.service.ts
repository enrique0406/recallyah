import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { GooglePlayVerifier } from '../infrastructure/store/google-play.verifier';
import { AppleVerifier } from '../infrastructure/store/apple.verifier';
import { PlanService } from './plan.service';
import {
  grantsPro,
  type Platform,
  type StoreSubscription,
} from '../domain/subscription.types';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GooglePlayVerifier,
    private readonly apple: AppleVerifier,
    private readonly plan: PlanService,
  ) {}

  /**
   * POST /billing/verify — el cliente compró y manda el recibo. Se le pregunta a la
   * TIENDA qué compró de verdad; el cliente nunca es fuente de verdad (un APK
   * parcheado puede mandar cualquier cosa).
   */
  async verifyPurchase(
    userId: string,
    platform: Platform,
    token: string,
  ): Promise<{ isPro: boolean; expiresAt: Date | null }> {
    const sub =
      platform === 'google' ? await this.google.verify(token) : await this.apple.verify(token);

    await this.applySubscription(userId, sub);
    const isPro = grantsPro(sub.status, sub.expiresAt);
    return { isPro, expiresAt: sub.expiresAt };
  }

  /**
   * Guarda/actualiza la suscripción y refleja el plan en el usuario. Idempotente
   * por `transactionId`: el mismo recibo reenviado (reintento del cliente, webhook
   * que llega después) actualiza la fila, no crea otra.
   */
  async applySubscription(userId: string, sub: StoreSubscription): Promise<void> {
    await this.prisma.subscription.upsert({
      where: { transactionId: sub.transactionId },
      create: {
        userId,
        platform: sub.platform,
        // Platform ('google' | 'apple') y SubscriptionSource comparten esos dos
        // valores exactos: una compra real siempre entra por acá, nunca 'manual'
        // (eso solo lo crea el backoffice, en admin-billing.service.ts).
        source: sub.platform,
        productId: sub.productId,
        transactionId: sub.transactionId,
        purchaseToken: sub.purchaseToken,
        status: sub.status,
        expiresAt: sub.expiresAt,
        autoRenewing: sub.autoRenewing,
      },
      update: {
        status: sub.status,
        expiresAt: sub.expiresAt,
        autoRenewing: sub.autoRenewing,
      },
    });

    await this.refreshUserPlan(userId);
  }

  /**
   * Recalcula el Pro de un usuario a partir de sus suscripciones.
   *
   * Las cuentas "regaladas a mano" vienen de dos vías distintas:
   *   · `scripts/grant-pro.ts` (pruebas, la cuenta del revisor de Apple): setea
   *     proSource='grant' SIN crear ninguna Subscription. A esas no se las toca
   *     acá (subs.length === 0): no tienen nada que vencer, y sin esta excepción
   *     el cron de expiración les apagaría el Pro.
   *   · POST /admin/users/:id/grant-pro (backoffice): SÍ crea una Subscription
   *     con source='manual' y expiresAt real. Esa participa del cálculo de
   *     `vigente` igual que una de apple/google, así que el cron de arriba
   *     (`expireStale`) también la vence cuando corresponde.
   */
  async refreshUserPlan(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { proSource: true },
    });
    if (!user) return;

    const subs = await this.prisma.subscription.findMany({ where: { userId } });
    if (user.proSource === 'grant' && subs.length === 0) return;

    const activeManual = subs.some(
      (s) =>
        s.source === 'manual' &&
        grantsPro(s.status as StoreSubscription['status'], s.expiresAt),
    );
    const activeReal = subs.some(
      (s) =>
        s.source !== 'manual' &&
        grantsPro(s.status as StoreSubscription['status'], s.expiresAt),
    );
    const vigente = activeManual || activeReal;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        isPro: vigente,
        proSource: activeManual ? 'grant' : activeReal ? 'purchase' : null,
      },
    });

    // El plan cambió: descongelar (si volvió a Pro) o congelar el exceso (si cayó
    // a Free). Sin esto, un downgrade dejaría al usuario con 40 items activos.
    await this.plan.syncPlan(userId);
  }

  /** El usuario dueño de un purchaseToken (para los webhooks, que no traen userId). */
  async userIdByToken(purchaseToken: string): Promise<string | null> {
    const sub = await this.prisma.subscription.findFirst({
      where: { purchaseToken },
      select: { userId: true },
    });
    return sub?.userId ?? null;
  }

  /**
   * Red de seguridad diaria: si un webhook se perdió, esto apaga el Pro de las
   * suscripciones que ya vencieron. Sin esto, quien cancela se queda Pro para
   * siempre ante un solo webhook perdido.
   */
  async expireStale(): Promise<number> {
    const vencidas = await this.prisma.subscription.findMany({
      where: {
        expiresAt: { lt: new Date() },
        status: { notIn: ['expired', 'refunded'] },
      },
      select: { id: true, userId: true },
    });
    if (vencidas.length === 0) return 0;

    await this.prisma.subscription.updateMany({
      where: { id: { in: vencidas.map((v) => v.id) } },
      data: { status: 'expired' },
    });

    const usuarios = [...new Set(vencidas.map((v) => v.userId))];
    for (const userId of usuarios) await this.refreshUserPlan(userId);

    this.logger.log(`Expiradas ${vencidas.length} suscripciones (${usuarios.length} usuarios)`);
    return vencidas.length;
  }
}

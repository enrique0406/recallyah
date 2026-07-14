import { Body, Controller, HttpCode, Logger, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../../shared/auth/jwt-auth.guard';
import { CurrentUser } from '../../../../shared/auth/current-user.decorator';
import type { AuthUser } from '../../../../shared/auth/jwt-auth.guard';
import { BillingService } from '../../application/billing.service';
import { PlanService } from '../../application/plan.service';
import { AppleVerifier } from '../store/apple.verifier';
import { GooglePlayVerifier } from '../store/google-play.verifier';
import { SelectActiveItemsDto, VerifyPurchaseDto } from './dto/billing.dto';

// Notificación V2 de Apple (App Store Server Notifications).
interface AppleNotification {
  notificationType: string;
  data?: { signedTransactionInfo?: string };
}
interface AppleTx {
  originalTransactionId: string;
}

// RTDN de Google: llega por Pub/Sub, con el payload en base64.
interface PubSubPush {
  message?: { data?: string };
}
interface GoogleRtdn {
  subscriptionNotification?: { purchaseToken: string; notificationType: number };
}

@Controller('billing')
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(
    private readonly billing: BillingService,
    private readonly plan: PlanService,
    private readonly apple: AppleVerifier,
    private readonly google: GooglePlayVerifier,
  ) {}

  // POST /api/billing/verify { platform, token } → { isPro, expiresAt }
  // El cliente compró y manda el recibo. Se valida contra la tienda.
  @Post('verify')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @HttpCode(200)
  verify(@CurrentUser() user: AuthUser, @Body() dto: VerifyPurchaseDto) {
    return this.billing.verifyPurchase(user.userId, dto.platform, dto.token);
  }

  // POST /api/billing/plan/selection { itemIds } → { ok:true }
  // Al bajar a Free con más items de los que entran, el usuario elige cuáles quedan
  // activos. También sirve para intercambiar después (descongelar uno congelando otro).
  @Post('plan/selection')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async select(@CurrentUser() user: AuthUser, @Body() dto: SelectActiveItemsDto) {
    await this.plan.setActiveSelection(user.userId, dto.itemIds);
    return { ok: true };
  }

  // POST /api/billing/webhooks/apple — App Store Server Notifications V2.
  // Sin auth de sesión (lo llama Apple): la autenticidad la da la FIRMA del JWS.
  // Renovación, cancelación, expiración, reembolso, grace period: sin esto, quien
  // cancela se queda Pro para siempre.
  @Post('webhooks/apple')
  @HttpCode(200)
  async appleWebhook(@Body() body: { signedPayload?: string }) {
    if (!body.signedPayload) return { ok: true };
    try {
      const notif = await this.apple.verifySignedPayload<AppleNotification>(body.signedPayload);
      const signedTx = notif.data?.signedTransactionInfo;
      if (!signedTx) return { ok: true };

      const tx = await this.apple.verifySignedPayload<AppleTx>(signedTx);
      const userId = await this.billing.userIdByToken(tx.originalTransactionId);
      if (!userId) {
        // Compra que nunca pasó por /verify (o de otro entorno): no hay a quién
        // aplicarle nada. No es un error nuestro.
        this.logger.warn(`Webhook de Apple sin usuario: ${tx.originalTransactionId}`);
        return { ok: true };
      }

      // No confiamos en el tipo de notificación para decidir el estado: le
      // preguntamos a Apple el estado ACTUAL. Una notificación vieja o fuera de
      // orden no puede dejar el plan en un estado incorrecto.
      const sub = await this.apple.verify(tx.originalTransactionId);
      await this.billing.applySubscription(userId, sub);
      this.logger.log(`Apple ${notif.notificationType} → ${sub.status} (${userId})`);
    } catch (e) {
      // Devolvemos 200 igual: si respondemos error, Apple reintenta en loop. El
      // cron diario de expiración es la red que atrapa lo que se pierda acá.
      this.logger.error(`Webhook de Apple falló: ${String(e)}`);
    }
    return { ok: true };
  }

  // POST /api/billing/webhooks/google — Real-time Developer Notifications (Pub/Sub).
  //
  // TODO(cuentas): validar el token OIDC que Pub/Sub manda en el header
  // Authorization (que el push venga del topic nuestro y no de un tercero). Hoy
  // esto es idempotente y solo re-consulta a Google —el peor caso de un POST falso
  // es una consulta de más—, pero antes de producción hay que cerrarlo.
  // El @Throttle es la contención mientras el TODO de arriba siga abierto: sin
  // validar el OIDC, cualquiera puede POSTear acá y hacernos consultar a Google.
  // No puede otorgar Pro (el estado se re-pregunta a la tienda), pero sin límite era
  // amplificación gratis contra nuestro propio backend.
  //
  // 120/min: holgado para el tráfico real de Pub/Sub (reintentos incluidos) y
  // suficiente para que un flood no nos use de trampolín.
  @Post('webhooks/google')
  @Throttle({ default: { ttl: 60000, limit: 120 } })
  @HttpCode(200)
  async googleWebhook(@Body() body: PubSubPush) {
    const raw = body.message?.data;
    if (!raw) return { ok: true };
    try {
      const rtdn = JSON.parse(
        Buffer.from(raw, 'base64').toString('utf8'),
      ) as GoogleRtdn;
      const token = rtdn.subscriptionNotification?.purchaseToken;
      if (!token) return { ok: true }; // test notification / otra cosa

      const userId = await this.billing.userIdByToken(token);
      if (!userId) {
        this.logger.warn('Webhook de Google sin usuario para ese purchaseToken');
        return { ok: true };
      }

      // Igual que en Apple: preguntamos el estado real, no lo deducimos del tipo.
      const sub = await this.google.verify(token);
      await this.billing.applySubscription(userId, sub);
      this.logger.log(`Google RTDN → ${sub.status} (${userId})`);
    } catch (e) {
      this.logger.error(`Webhook de Google falló: ${String(e)}`);
    }
    return { ok: true };
  }
}

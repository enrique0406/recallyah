import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { RevenueCatWebhookGuard } from './revenuecat-webhook.guard';
import { RevenueCatWebhookService } from '../../application/revenuecat-webhook.service';
import type { RevenueCatWebhookBody } from '../../domain/revenuecat-event.types';

// POST /api/billing/webhooks/revenuecat — eventos de RevenueCat (Pro + gcoin).
//
// Sin JwtAuthGuard: lo llama RevenueCat, no un usuario. La autenticidad la da
// `RevenueCatWebhookGuard` (header Authorization == REVENUECAT_WEBHOOK_AUTH_HEADER).
// Idempotente por `event.id` (ver RevenueCatWebhookService).
//
// Responde 200 en éxito y en los "no hay nada que hacer" (usuario no encontrado,
// evento sin mapeo). Un fallo REAL propaga 500 → RevenueCat reintenta (hasta 5x),
// y la dedupe ya se soltó para procesar limpio.
//
// 120/min: holgado para el tráfico real (con reintentos) sin servir de trampolín.
@Controller('billing')
export class RevenueCatWebhookController {
  constructor(private readonly webhook: RevenueCatWebhookService) {}

  @Post('webhooks/revenuecat')
  @UseGuards(RevenueCatWebhookGuard)
  @Throttle({ default: { ttl: 60000, limit: 120 } })
  @HttpCode(200)
  async revenuecat(@Body() body: RevenueCatWebhookBody): Promise<{ ok: true }> {
    await this.webhook.handle(body);
    return { ok: true };
  }
}

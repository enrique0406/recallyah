import { Module } from '@nestjs/common';
import { BillingModule } from './billing.module';
import { CoinsModule } from '../coins/coins.module';
import { RevenueCatWebhookController } from './infrastructure/http/revenuecat-webhook.controller';
import { RevenueCatWebhookGuard } from './infrastructure/http/revenuecat-webhook.guard';
import { RevenueCatWebhookService } from './application/revenuecat-webhook.service';

// Webhook de RevenueCat (suscripción Pro + packs de gcoin consumibles).
//
// Módulo APARTE de BillingModule a propósito: para acreditar gcoin necesita
// `CoinsModule`, y BillingModule NO puede importarlo sin crear un ciclo de
// módulos (CoinsModule → Items/CompletionsModule → BillingModule). Acá los dos
// conviven sin ciclo porque NADA importa este módulo — es una hoja del árbol.
//
//   · BillingModule aporta `BillingService` (applySubscription / refreshUserPlan).
//   · CoinsModule aporta `COINS_REPOSITORY` (credit / hasEntry).
@Module({
  imports: [BillingModule, CoinsModule],
  controllers: [RevenueCatWebhookController],
  providers: [RevenueCatWebhookService, RevenueCatWebhookGuard],
})
export class RevenueCatWebhookModule {}

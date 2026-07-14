import { Module } from '@nestjs/common';
import { BillingController } from './infrastructure/http/billing.controller';
import { BillingService } from './application/billing.service';
import { PlanService } from './application/plan.service';
import { GooglePlayVerifier } from './infrastructure/store/google-play.verifier';
import { AppleVerifier } from './infrastructure/store/apple.verifier';
import { SubscriptionExpiryScheduler } from './infrastructure/scheduler/subscription-expiry.scheduler';

@Module({
  controllers: [BillingController],
  providers: [
    BillingService,
    PlanService,
    GooglePlayVerifier,
    AppleVerifier,
    SubscriptionExpiryScheduler,
  ],
  // PlanService lo usan items y completions para no dejar tocar un item congelado.
  exports: [PlanService, BillingService],
})
export class BillingModule {}

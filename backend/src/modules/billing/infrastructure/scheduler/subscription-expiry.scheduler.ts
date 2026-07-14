import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BillingService } from '../../application/billing.service';
import { esInstanciaDeCron } from '../../../../core/domain/cluster';

// Red de seguridad diaria: apaga el Pro de las suscripciones vencidas.
//
// Los webhooks son la vía normal, pero se pierden (caída del server, Pub/Sub con
// problemas, un deploy justo en el momento). Sin este barrido, un solo webhook
// perdido deja a alguien Pro para siempre — gratis.
@Injectable()
export class SubscriptionExpiryScheduler {
  private readonly logger = new Logger(SubscriptionExpiryScheduler.name);

  constructor(private readonly billing: BillingService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async barrer(): Promise<void> {
    if (!esInstanciaDeCron()) return; // con varias instancias, barre solo la 0
    try {
      const n = await this.billing.expireStale();
      if (n > 0) this.logger.log(`Barrido diario: ${n} suscripciones expiradas`);
    } catch (e) {
      this.logger.error(`Barrido de suscripciones falló: ${String(e)}`);
    }
  }
}

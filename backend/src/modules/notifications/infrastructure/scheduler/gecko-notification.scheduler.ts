import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from '../../application/notifications.service';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../../domain/notification.repository.port';
import { localNow, slotForHour, isQuietHour } from '../../domain/tz';

// Barre usuarios cada hora y procesa solo a quienes su hora LOCAL cae en un slot
// (mañana / tarde / semanal). Hoy solo PERSISTE el evento (el feed in-app lo
// sirve por /notifications/pending). Cuando exista transporte push (FCM/APNs vía
// Capacitor / web push), este mismo punto dispara el envío.
@Injectable()
export class GeckoNotificationScheduler {
  private readonly logger = new Logger(GeckoNotificationScheduler.name);

  constructor(
    private readonly service: NotificationsService,
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: NotificationRepository,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async processHourlyBatch(): Promise<void> {
    const userIds = await this.repo.allUserIds();
    let produced = 0;
    for (const userId of userIds) {
      try {
        const meta = await this.repo.getUserMeta(userId);
        if (!meta) continue;
        const now = localNow(meta.timezone);
        if (isQuietHour(now.hour)) continue;
        const slot = slotForHour(now);
        if (!slot) continue;
        const eventId = await this.service.runSlotForUser(userId, slot, true); // true = entrega push
        if (eventId) produced++;
      } catch (e) {
        this.logger.warn(`batch falló para ${userId}: ${String(e)}`);
      }
    }
    this.logger.log(`Gecko batch: ${produced} notificación(es) en ${userIds.length} usuario(s)`);
  }
}

import { Module } from '@nestjs/common';
import { NotificationsController } from './infrastructure/http/notifications.controller';
import { PushTokensController } from './infrastructure/http/push-tokens.controller';
import { PrismaNotificationRepository } from './infrastructure/persistence/prisma-notification.repository';
import { GeckoNotificationScheduler } from './infrastructure/scheduler/gecko-notification.scheduler';
import { PushDeliveryService } from './infrastructure/push/push-delivery.service';
import { ExpoPushService } from './infrastructure/push/expo-push.service';
import { NOTIFICATION_REPOSITORY } from './domain/notification.repository.port';
import { GeckoDeciderService } from './domain/gecko-decider.service';
import { NotificationRevalidatorService } from './domain/notification-revalidator.service';
import { ContextBuilderService } from './application/context-builder.service';
import { NotificationsService } from './application/notifications.service';
import { ItemsModule } from '../items/items.module';
import { CompletionsModule } from '../completions/completions.module';
import { PetModule } from '../pet/pet.module';
import { AppDaysModule } from '../app-days/app-days.module';

const repoProvider = {
  provide: NOTIFICATION_REPOSITORY,
  useClass: PrismaNotificationRepository,
};

// Motor de notificaciones del gecko. Reutiliza los casos de listar de items /
// completions / pet / app-days para armar el contexto por usuario.
@Module({
  imports: [ItemsModule, CompletionsModule, PetModule, AppDaysModule],
  controllers: [NotificationsController, PushTokensController],
  providers: [
    repoProvider,
    GeckoDeciderService,
    NotificationRevalidatorService,
    ContextBuilderService,
    PushDeliveryService,
    ExpoPushService,
    NotificationsService,
    GeckoNotificationScheduler,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}

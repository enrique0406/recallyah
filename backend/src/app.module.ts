import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { SentryModule } from '@sentry/nestjs/setup';
import { HealthController } from './core/health.controller';
import { AllExceptionsFilter } from './core/all-exceptions.filter';
import { RequestIdMiddleware } from './core/request-id.middleware';
import { CfThrottlerGuard } from './core/cf-throttler.guard';
import { PrismaModule } from './shared/prisma/prisma.module';
import { SharedAuthModule } from './shared/auth/shared-auth.module';
import { SecurityModule } from './shared/security/security.module';
import { AuthModule } from './modules/auth/auth.module';
import { ItemsModule } from './modules/items/items.module';
import { CompletionsModule } from './modules/completions/completions.module';
import { NotesModule } from './modules/notes/notes.module';
import { PetModule } from './modules/pet/pet.module';
import { CoinsModule } from './modules/coins/coins.module';
import { ChestsModule } from './modules/chests/chests.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { StreakModule } from './modules/streak/streak.module';
import { FriendsModule } from './modules/friends/friends.module';
import { RetosModule } from './modules/retos/retos.module';
import { DesafiosModule } from './modules/desafios/desafios.module';
import { StoreModule } from './modules/store/store.module';
import { DivisasModule } from './modules/divisas/divisas.module';
import { GeckosModule } from './modules/geckos/geckos.module';
import { AppDaysModule } from './modules/app-days/app-days.module';
import { TagsModule } from './modules/tags/tags.module';
import { DataModule } from './modules/data/data.module';
import { MetricsModule } from './modules/metrics/metrics.module';
import { AiModule } from './modules/ai/ai.module';
import { BillingModule } from './modules/billing/billing.module';
import { RevenueCatWebhookModule } from './modules/billing/revenuecat-webhook.module';
import { AdminModule } from './modules/admin/admin.module';
import { WhitelistModule } from './modules/whitelist/whitelist.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { LigasModule } from './modules/ligas/ligas.module';
import { EmailModule } from './email/email.module';
import { StoryModule } from './modules/story/story.module';
import { GymsModule } from './modules/gyms/gyms.module';
import { StepsModule } from './modules/steps/steps.module';

@Module({
  imports: [
    // Sentry. La init de verdad vive en instrument.ts (que se importa ANTES que
    // nada en main.ts); esto solo engancha el SDK al ciclo de vida de Nest.
    SentryModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true }),
    // Tareas programadas (barrido horario de notificaciones del gecko).
    ScheduleModule.forRoot(),
    // Rate limit general: 200 req / 60s por IP (las rutas de auth lo bajan).
    //
    // ⚠️ El storage es EN MEMORIA del proceso. Dos consecuencias, asumidas para la
    // beta y anotadas para cuando esto escale (Bloque C del plan):
    //  · un restart borra los contadores → una ventana corta sin límite;
    //  · con varias instancias, cada una cuenta por su lado → el límite real se
    //    multiplica por la cantidad de procesos. Por eso PM2 corre `instances: 1`.
    // El día que haga falta escalar horizontal: storage de Redis acá y en la cuota
    // de IA (ai-quota.guard) y el backoff de login (login-backoff.service), que
    // tienen exactamente el mismo problema.
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 200 }]),
    PrismaModule,
    SharedAuthModule,
    SecurityModule,
    EmailModule,
    AuthModule,
    ItemsModule,
    CompletionsModule,
    NotesModule,
    PetModule,
    CoinsModule,
    ChestsModule,
    InventoryModule,
    StreakModule,
    FriendsModule,
    RetosModule,
    DesafiosModule,
    StoreModule,
    DivisasModule,
    GeckosModule,
    AppDaysModule,
    TagsModule,
    DataModule,
    MetricsModule,
    AiModule,
    BillingModule,
    RevenueCatWebhookModule,
    AdminModule,
    WhitelistModule,
    NotificationsModule,
    LigasModule,
    StoryModule,
    GymsModule,
    StepsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Guard custom: lee la IP real de Cloudflare (CF-Connecting-IP) cuando
    // TRUST_CF_HEADER=true; si no, usa req.ip normal.
    { provide: APP_GUARD, useClass: CfThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  // El request-id se asigna en TODA petición: es el hilo que ata el error de
  // Sentry con la línea del log y con lo que vio el usuario.
  configure(consumer: MiddlewareConsumer): void {
    // '{*splat}' y no '*': Nest 11 va sobre Express 5 / path-to-regexp v8, donde el
    // comodín pelado ya no es válido. Con '*' arranca igual —lo auto-convierte— pero
    // deja un WARN en cada boot y depende de una capa de compatibilidad que en algún
    // momento se va a ir.
    consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');
  }
}

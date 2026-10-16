import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { PetModule } from '../pet/pet.module';
import { ChestsModule } from '../chests/chests.module';
import { InventoryModule } from '../inventory/inventory.module';
import { LigasModule } from '../ligas/ligas.module';
import { CompletionsController } from './infrastructure/http/completions.controller';
import { PrismaCompletionRepository } from './infrastructure/persistence/prisma-completion.repository';
import { COMPLETION_REPOSITORY } from './domain/completion.repository.port';
import { CompletionCoinsService } from './application/completion-coins.service';
import {
  FinalizeExpiredTimersUseCase,
  ListCompletionsUseCase,
  ListRecentCompletionsUseCase,
  SetCompletionCountUseCase,
  ToggleCompletionUseCase,
} from './application/use-cases/completion.use-cases';

const repoProvider = {
  provide: COMPLETION_REPOSITORY,
  useClass: PrismaCompletionRepository,
};

@Module({
  // BillingModule aporta PlanService: un item congelado no se puede completar.
  // PetModule aporta RecalcPetPointsUseCase: marcar/desmarcar mueve los puntos.
  // ChestsModule: 3 rutinas completadas = 1 cofre (spec Parte 8).
  // InventoryModule: poción de XP activa → XP extra al completar.
  // LigasModule: completar actualiza el XP de la semana en la liga global.
  imports: [BillingModule, PetModule, ChestsModule, InventoryModule, LigasModule],
  controllers: [CompletionsController],
  providers: [
    repoProvider,
    CompletionCoinsService,
    ToggleCompletionUseCase,
    SetCompletionCountUseCase,
    FinalizeExpiredTimersUseCase,
    ListCompletionsUseCase,
    ListRecentCompletionsUseCase,
  ],
  // ListCompletions → historial completo (notificaciones: racha e hitos).
  // ListRecentCompletions → ventana acotada (snapshot de la app).
  // FinalizeExpiredTimers → GET /data cierra cronómetros vencidos.
  exports: [
    repoProvider,
    ListCompletionsUseCase,
    ListRecentCompletionsUseCase,
    FinalizeExpiredTimersUseCase,
  ],
})
export class CompletionsModule {}

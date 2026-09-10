import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { PetModule } from '../pet/pet.module';
import { CompletionsController } from './infrastructure/http/completions.controller';
import { PrismaCompletionRepository } from './infrastructure/persistence/prisma-completion.repository';
import { COMPLETION_REPOSITORY } from './domain/completion.repository.port';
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
  imports: [BillingModule, PetModule],
  controllers: [CompletionsController],
  providers: [
    repoProvider,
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

import { Module } from '@nestjs/common';
import { CoinsController } from './infrastructure/http/coins.controller';
import { PrismaCoinsRepository } from './infrastructure/persistence/prisma-coins.repository';
import { COINS_REPOSITORY } from './domain/coins.repository.port';
import {
  ClaimAdRewardUseCase,
  ClaimDailyUseCase,
  DoubleWithAdUseCase,
  GetCoinsUseCase,
} from './application/coins.use-cases';
import { ItemsModule } from '../items/items.module';
import { CompletionsModule } from '../completions/completions.module';

const repoProvider = { provide: COINS_REPOSITORY, useClass: PrismaCoinsRepository };

@Module({
  // Para saber qué tenía programado el usuario y cuánto cumplió: los items y el
  // historial completo de completions. Los dos módulos ya exportan esos casos de uso.
  imports: [ItemsModule, CompletionsModule],
  controllers: [CoinsController],
  providers: [repoProvider, GetCoinsUseCase, ClaimDailyUseCase, DoubleWithAdUseCase, ClaimAdRewardUseCase],
  exports: [repoProvider],
})
export class CoinsModule {}

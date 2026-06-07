import { Module } from '@nestjs/common';
import { MetricsController } from './infrastructure/http/metrics.controller';
import {
  ItemMetricsUseCase,
  PetMetricsUseCase,
} from './application/metrics.use-cases';
import { ItemsModule } from '../items/items.module';
import { CompletionsModule } from '../completions/completions.module';
import { AppDaysModule } from '../app-days/app-days.module';

// Importa los módulos que EXPORTAN los puertos (repos) que estas métricas usan.
@Module({
  imports: [ItemsModule, CompletionsModule, AppDaysModule],
  controllers: [MetricsController],
  providers: [ItemMetricsUseCase, PetMetricsUseCase],
})
export class MetricsModule {}

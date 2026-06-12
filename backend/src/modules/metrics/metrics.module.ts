import { Module } from '@nestjs/common';
import { MetricsController } from './infrastructure/http/metrics.controller';
import { ItemMetricsUseCase } from './application/metrics.use-cases';
import { ItemsModule } from '../items/items.module';
import { CompletionsModule } from '../completions/completions.module';

// Importa los módulos que EXPORTAN los puertos (repos) que estas métricas usan.
@Module({
  imports: [ItemsModule, CompletionsModule],
  controllers: [MetricsController],
  providers: [ItemMetricsUseCase],
})
export class MetricsModule {}

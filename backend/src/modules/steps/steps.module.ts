import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { StepsController } from './infrastructure/http/steps.controller';
import { RoutineStepsService } from './application/routine-steps.service';

// Mini hábitos de rutina. Exporta el servicio para que el snapshot (DataModule)
// los incluya.
@Module({
  imports: [BillingModule],
  controllers: [StepsController],
  providers: [RoutineStepsService],
  exports: [RoutineStepsService],
})
export class StepsModule {}

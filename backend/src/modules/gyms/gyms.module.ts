import { Module } from '@nestjs/common';
import { GymGuard } from './infrastructure/http/gym.guard';
import {
  AdminGymsController,
  GymHealthController,
  GymMeController,
  GymMembersController,
  GymRoutinesController,
  GymSettingsController,
} from './infrastructure/http/gym.controllers';
import { GymMembersService } from './application/gym-members.service';
import { GymRoutinesService } from './application/gym-routines.service';
import { GymHealthService } from './application/gym-health.service';
import { GymSettingsService } from './application/gym-settings.service';
import { GymJoinService } from './application/gym-join.service';
import { GymJoinController, GymRequestsController } from './infrastructure/http/gym-join.controller';
import { BillingModule } from '../billing/billing.module';

// Panel del gimnasio (socios, pagos, rutinas, medidas, QR) + alta de gyms desde
// el backoffice de Recallyah. Ver el bloque "PANEL DE GIMNASIO" en schema.prisma.
@Module({
  // BillingModule: el canje del QR regala Pro (refreshUserPlan).
  imports: [BillingModule],
  controllers: [
    GymJoinController,
    GymRequestsController,
    GymMeController,
    GymMembersController,
    GymRoutinesController,
    GymHealthController,
    GymSettingsController,
    AdminGymsController,
  ],
  providers: [GymGuard, GymMembersService, GymRoutinesService, GymHealthService, GymSettingsService, GymJoinService],
})
export class GymsModule {}

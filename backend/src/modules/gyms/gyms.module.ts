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
import { GymClassesService } from './application/gym-classes.service';
import { GymClassPushService } from './application/gym-class-push.service';
import { GymPushService } from './application/gym-push.service';
import { GymDuePushService } from './application/gym-due-push.service';
import { AppGymClassesController, GymClassesController } from './infrastructure/http/gym-classes.controller';
import { GymInvitesService } from './application/gym-invites.service';
import { GymInvitesController, PublicGymInvitesController } from './infrastructure/http/gym-invites.controller';
import { GymCatalogService } from './application/gym-catalog.service';
import { GymBranchesController, GymPlansController } from './infrastructure/http/gym-catalog.controller';
import { GymAuditService } from './application/gym-audit.service';
import { GymLeadsService } from './application/gym-leads.service';
import { AdminGymLeadsController } from './infrastructure/http/gym-leads.controller';
import { GymPlatformService } from './application/gym-platform.service';
import { AdminGymBoardController } from './infrastructure/http/gym-platform.controller';
import { BillingModule } from '../billing/billing.module';

// Panel del gimnasio (socios, pagos, rutinas, medidas, QR) + alta de gyms desde
// el backoffice de Recallyah. Ver el bloque "PANEL DE GIMNASIO" en schema.prisma.
@Module({
  // BillingModule: el canje del QR regala Pro (refreshUserPlan).
  imports: [BillingModule],
  controllers: [
    GymJoinController,
    GymRequestsController,
    GymClassesController,
    AppGymClassesController,
    GymMeController,
    GymMembersController,
    GymRoutinesController,
    GymHealthController,
    GymSettingsController,
    GymBranchesController,
    GymPlansController,
    GymInvitesController,
    PublicGymInvitesController,
    AdminGymsController,
    AdminGymLeadsController,
    AdminGymBoardController,
  ],
  providers: [GymGuard, GymMembersService, GymRoutinesService, GymHealthService, GymSettingsService, GymJoinService, GymClassesService, GymClassPushService, GymPushService, GymDuePushService, GymInvitesService, GymCatalogService, GymLeadsService, GymPlatformService, GymAuditService],
})
export class GymsModule {}

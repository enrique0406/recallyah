import { Module } from '@nestjs/common';
import { AdminUsersController } from './infrastructure/http/admin-users.controller';
import { AdminAuditController } from './infrastructure/http/admin-audit.controller';
import { AdminMeController } from './infrastructure/http/admin-me.controller';
import { AdminMetricsController } from './infrastructure/http/admin-metrics.controller';
import { AdminAccountsController } from './infrastructure/http/admin-accounts.controller';
import { AdminStoryController } from './infrastructure/http/admin-story.controller';
import { AdminBillingService } from './application/admin-billing.service';
import { AdminProfileService } from './application/admin-profile.service';
import { AdminGeckosService } from './application/admin-geckos.service';
import { AdminPetService } from './application/admin-pet.service';
import { AdminCoinsService } from './application/admin-coins.service';
import { AdminAuditService } from './application/admin-audit.service';
import { AdminMetricsService } from './application/admin-metrics.service';
import { AdminUserListService } from './application/admin-user-list.service';
import { AdminUserLookupService } from './application/admin-user-lookup.service';
import { CoinsModule } from '../coins/coins.module';
import { AppDaysModule } from '../app-days/app-days.module';

@Module({
  // CoinsModule exporta COINS_REPOSITORY; AppDaysModule exporta ListAppDaysUseCase.
  // AdminProfileService reusa los dos en vez de reimplementar streak/coins.
  imports: [CoinsModule, AppDaysModule],
  controllers: [AdminUsersController, AdminAuditController, AdminMetricsController, AdminMeController, AdminStoryController, AdminAccountsController],
  providers: [
    AdminBillingService,
    AdminProfileService,
    AdminGeckosService,
    AdminPetService,
    AdminCoinsService,
    AdminAuditService,
    AdminMetricsService,
    AdminUserListService,
    AdminUserLookupService,
  ],
})
export class AdminModule {}

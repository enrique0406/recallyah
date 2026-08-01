import { Module } from '@nestjs/common';
import { AdminUsersController } from './infrastructure/http/admin-users.controller';
import { AdminBillingService } from './application/admin-billing.service';
import { AdminProfileService } from './application/admin-profile.service';
import { AdminGeckosService } from './application/admin-geckos.service';
import { AdminPetService } from './application/admin-pet.service';
import { AdminCoinsService } from './application/admin-coins.service';
import { AdminUserLookupService } from './application/admin-user-lookup.service';
import { CoinsModule } from '../coins/coins.module';
import { AppDaysModule } from '../app-days/app-days.module';

@Module({
  // CoinsModule exporta COINS_REPOSITORY; AppDaysModule exporta ListAppDaysUseCase.
  // AdminProfileService reusa los dos en vez de reimplementar streak/coins.
  imports: [CoinsModule, AppDaysModule],
  controllers: [AdminUsersController],
  providers: [
    AdminBillingService,
    AdminProfileService,
    AdminGeckosService,
    AdminPetService,
    AdminCoinsService,
    AdminUserLookupService,
  ],
})
export class AdminModule {}

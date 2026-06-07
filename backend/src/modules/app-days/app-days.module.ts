import { Module } from '@nestjs/common';
import { AppDaysController } from './infrastructure/http/app-days.controller';
import { PrismaAppDayRepository } from './infrastructure/persistence/prisma-app-day.repository';
import { APP_DAY_REPOSITORY } from './domain/app-day.repository.port';
import {
  ListAppDaysUseCase,
  TouchAppDayUseCase,
} from './application/use-cases/app-day.use-cases';

const repoProvider = {
  provide: APP_DAY_REPOSITORY,
  useClass: PrismaAppDayRepository,
};

@Module({
  controllers: [AppDaysController],
  providers: [repoProvider, TouchAppDayUseCase, ListAppDaysUseCase],
  exports: [repoProvider, ListAppDaysUseCase],
})
export class AppDaysModule {}

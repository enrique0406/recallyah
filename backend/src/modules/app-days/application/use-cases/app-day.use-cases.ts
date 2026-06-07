import { Inject, Injectable } from '@nestjs/common';
import {
  APP_DAY_REPOSITORY,
  type AppDayRepository,
} from '../../domain/app-day.repository.port';

@Injectable()
export class TouchAppDayUseCase {
  constructor(
    @Inject(APP_DAY_REPOSITORY) private readonly repo: AppDayRepository,
  ) {}
  async execute(userId: string, day: string): Promise<string[]> {
    await this.repo.touch(userId, day);
    return this.repo.findAllByUser(userId);
  }
}

@Injectable()
export class ListAppDaysUseCase {
  constructor(
    @Inject(APP_DAY_REPOSITORY) private readonly repo: AppDayRepository,
  ) {}
  execute(userId: string): Promise<string[]> {
    return this.repo.findAllByUser(userId);
  }
}

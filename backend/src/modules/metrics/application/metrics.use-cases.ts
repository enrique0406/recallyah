import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ITEM_REPOSITORY, type ItemRepository } from '../../items/domain/item.repository.port';
import {
  COMPLETION_REPOSITORY,
  type CompletionRepository,
} from '../../completions/domain/completion.repository.port';
import {
  APP_DAY_REPOSITORY,
  type AppDayRepository,
} from '../../app-days/domain/app-day.repository.port';
import {
  bestStreak,
  connectionStreak,
  consistency30d,
  currentStreak,
  fulfilledDayCount,
  heatmap,
  petPoints,
  type HeatCell,
} from '../domain/metrics';

export interface ItemMetrics {
  currentStreak: number;
  bestStreak: number;
  consistency30d: number;
  heatmap: HeatCell[];
}

export interface PetMetrics {
  fulfilledDayCount: number;
  connectionStreak: number;
  points: number;
}

@Injectable()
export class ItemMetricsUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly items: ItemRepository,
    @Inject(COMPLETION_REPOSITORY) private readonly completions: CompletionRepository,
  ) {}

  async execute(userId: string, itemId: string, span = 90): Promise<ItemMetrics> {
    const item = await this.items.findById(userId, itemId);
    if (!item) throw new NotFoundException('Item no encontrado');
    const comps = await this.completions.findByItem(userId, itemId);
    return {
      currentStreak: currentStreak(item, comps),
      bestStreak: bestStreak(item, comps),
      consistency30d: consistency30d(item, comps),
      heatmap: heatmap(item, comps, span),
    };
  }
}

@Injectable()
export class PetMetricsUseCase {
  constructor(
    @Inject(ITEM_REPOSITORY) private readonly items: ItemRepository,
    @Inject(COMPLETION_REPOSITORY) private readonly completions: CompletionRepository,
    @Inject(APP_DAY_REPOSITORY) private readonly appDays: AppDayRepository,
  ) {}

  async execute(userId: string): Promise<PetMetrics> {
    const [items, comps, days] = await Promise.all([
      this.items.findAllByUser(userId),
      this.completions.findAllByUser(userId),
      this.appDays.findAllByUser(userId),
    ]);
    return {
      fulfilledDayCount: fulfilledDayCount(items, comps),
      connectionStreak: connectionStreak(days),
      points: petPoints(items, comps),
    };
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { rollBotHourlySeconds } from '../../domain/bot-progress';
import { LEAGUE_REPOSITORY, type LeagueRepository } from '../../domain/league.repository.port';

export interface AdvanceBotsReport {
  updated: number;
}

@Injectable()
export class AdvanceBotProgressUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(random: () => number = Math.random): Promise<AdvanceBotsReport> {
    const bots = await this.repo.listActiveBotsWithTier();
    for (const bot of bots) {
      await this.repo.bumpRecoveredSeconds(bot.participantId, rollBotHourlySeconds(bot.tier, random));
    }
    return { updated: bots.length };
  }
}

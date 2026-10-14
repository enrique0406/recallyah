import { Inject, Injectable } from '@nestjs/common';
import { LEAGUE_GROUP_CAP } from '../../domain/league.constants';
import { LEAGUE_REPOSITORY, type LeagueRepository } from '../../domain/league.repository.port';

export interface FillBotsReport {
  groups: number;
  added: number;
}

@Injectable()
export class FillLeagueGroupsWithBotsUseCase {
  constructor(@Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository) {}

  async execute(): Promise<FillBotsReport> {
    const short = await this.repo.listShortActiveGlobalGroups();
    let added = 0;
    for (const g of short) {
      const missing = LEAGUE_GROUP_CAP - g.memberCount;
      if (missing <= 0) continue;
      await this.repo.addBotsToGroup(g.groupId, missing);
      added += missing;
    }
    return { groups: short.length, added };
  }
}

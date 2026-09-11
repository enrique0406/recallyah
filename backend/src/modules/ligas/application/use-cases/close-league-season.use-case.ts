import { Inject, Injectable } from '@nestjs/common';
import { LEAGUE_GROUP_CAP, WEEK_MS } from '../../domain/league.constants';
import type { LeagueEntity, LeagueResult } from '../../domain/league.entity';
import { LEAGUE_REPOSITORY, type LeagueRepository } from '../../domain/league.repository.port';
import { assignGroupResults, chunkIds, destinationTier } from '../../domain/season-results';
import { FillLeagueGroupsWithBotsUseCase } from './fill-league-groups-with-bots.use-case';

export interface CloseLeagueSeasonReport {
  seasonId: string;
  leagueName: string;
  noop: boolean;
  promoted: number;
  demoted: number;
  stayed: number;
}

@Injectable()
export class CloseLeagueSeasonUseCase {
  constructor(
    @Inject(LEAGUE_REPOSITORY) private readonly repo: LeagueRepository,
    private readonly fillBots: FillLeagueGroupsWithBotsUseCase,
  ) {}

  async closeDue(now = new Date()): Promise<CloseLeagueSeasonReport[]> {
    const due = await this.repo.listExpiredActiveSeasons(now);
    const reports: CloseLeagueSeasonReport[] = [];
    for (const season of due) {
      reports.push(await this.execute(season.id));
    }
    return reports;
  }

  async execute(leagueSeasonId: string): Promise<CloseLeagueSeasonReport> {
    const snapshot = await this.repo.findSeasonCloseSnapshot(leagueSeasonId);
    if (!snapshot || snapshot.season.status === 'closed') {
      return emptyReport(leagueSeasonId, snapshot?.league.name ?? '', true);
    }

    const participantResults: { id: string; result: LeagueResult }[] = [];
    const transitions: {
      userId: string;
      leagueSeasonId: string;
      leagueId: string;
      result: LeagueResult;
    }[] = [];
    const counts = { promoted: 0, demoted: 0, stayed: 0 };

    for (const { members } of snapshot.groups) {
      for (const { participant, result } of assignGroupResults(members, snapshot.league)) {
        participantResults.push({ id: participant.id, result });
        if (!participant.userId || participant.isBot) continue;
        transitions.push({
          userId: participant.userId,
          leagueSeasonId: snapshot.season.id,
          leagueId: snapshot.league.id,
          result,
        });
        counts[result]++;
      }
    }

    const applied = await this.repo.applySeasonClose({
      seasonId: snapshot.season.id,
      participantResults,
      transitions,
    });
    if (applied === 'already_closed') {
      return emptyReport(snapshot.season.id, snapshot.league.name, true);
    }

    const leftover = (await this.repo.listExpiredActiveSeasons(snapshot.season.endsAt)).filter(
      (s) => s.id !== snapshot.season.id,
    );
    if (leftover.length === 0) {
      await this.reseatFromLatestClosed();
    }
    await this.fillBots.execute();

    return {
      seasonId: snapshot.season.id,
      leagueName: snapshot.league.name,
      noop: false,
      ...counts,
    };
  }

  private async reseatFromLatestClosed(): Promise<void> {
    const leagues = await this.repo.listAllLeagues();
    if (leagues.length === 0) return;

    const closed = new Map<
      string,
      { season: { id: string; endsAt: Date }; league: LeagueEntity; members: { userId: string | null; isBot: boolean; result: LeagueResult | null }[] }
    >();
    for (const league of leagues) {
      const row = await this.repo.getLatestClosedSeasonWithMembers(league.id);
      if (row) closed.set(league.id, row);
    }

    const byTier = new Map(leagues.map((l) => [l.tier, l]));
    const pools = new Map<string, string[]>(leagues.map((l) => [l.id, []]));

    for (const league of leagues) {
      const source = closed.get(league.id);
      if (!source) continue;
      for (const member of source.members) {
        if (!member.userId || member.isBot) continue;
        const dest = resolveDestination(league, member.result ?? 'stayed', byTier, closed);
        pools.get(dest.id)!.push(member.userId);
      }
    }

    for (const league of leagues) {
      const userIds = uniqueSorted(pools.get(league.id) ?? []);
      const existingActive = await this.repo.findActiveSeason(league.id);
      if (existingActive && (await this.repo.countSeasonParticipants(existingActive.id)) > 0) {
        continue;
      }

      const prev = closed.get(league.id);
      const startsAt = prev?.season.endsAt ?? new Date();
      const season =
        existingActive ??
        (await this.repo.createSeason(league.id, startsAt, new Date(startsAt.getTime() + WEEK_MS)));

      for (const chunk of chunkIds(userIds, LEAGUE_GROUP_CAP)) {
        await this.repo.createGlobalGroupWithMembers(season.id, chunk);
      }
    }
  }
}

function resolveDestination(
  from: LeagueEntity,
  result: LeagueResult,
  byTier: Map<number, LeagueEntity>,
  closed: Map<string, unknown>,
): LeagueEntity {
  const target = byTier.get(destinationTier(from.tier, result));
  if (!target) return from;
  // No inyectar a mitad de temporada: si el destino todavía no cerró, se quedan.
  if (result !== 'stayed' && !closed.has(target.id)) return from;
  return target;
}

function uniqueSorted(ids: string[]): string[] {
  return [...new Set(ids)].sort();
}

function emptyReport(seasonId: string, leagueName: string, noop: boolean): CloseLeagueSeasonReport {
  return { seasonId, leagueName, noop, promoted: 0, demoted: 0, stayed: 0 };
}

import { Inject, Injectable } from '@nestjs/common';
import { BRONZE_TIER, LEAGUE_GROUP_CAP, WEEK_MS } from '../../domain/league.constants';
import type { LeagueEntity, LeagueResult } from '../../domain/league.entity';
import { LEAGUE_REPOSITORY, type LeagueRepository, type SeasonCloseSnapshot } from '../../domain/league.repository.port';
import { assignGroupResults, chunkIds, destinationTier } from '../../domain/season-results';
import { rankParticipants } from '../../domain/ranking';
import { isPayablePodiumSeat, leaguePodiumChestKey, podiumPayout, type PodiumPlace } from '../../domain/league-rewards';
import { ChestsService } from '../../../chests/chests.service';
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
    private readonly chests: ChestsService,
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
    if (!snapshot) {
      return emptyReport(leagueSeasonId, '', true);
    }

    // Si ya cerró, igual intentamos el podio: las claves de idempotencia cubren
    // el reintento (cierre OK + crash antes de acreditar).
    if (snapshot.season.status === 'closed') {
      await this.payoutGlobalPodium(snapshot);
      return emptyReport(snapshot.season.id, snapshot.league.name, true);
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
      await this.payoutGlobalPodium(snapshot);
      return emptyReport(snapshot.season.id, snapshot.league.name, true);
    }

    await this.payoutGlobalPodium(snapshot);

    const leftover = (await this.repo.listExpiredActiveSeasons(snapshot.season.endsAt)).filter(
      (s) => s.id !== snapshot.season.id,
    );
    if (leftover.length === 0) {
      await this.reseatFromLatestClosed();
      await this.seatNewcomers();
    }
    await this.fillBots.execute();

    return {
      seasonId: snapshot.season.id,
      leagueName: snapshot.league.name,
      noop: false,
      ...counts,
    };
  }

  /**
   * Paga el podio de CADA grupo global de la temporada.
   * Cada puesto (1º / 2º / 3º) se mira solo: si lo ocupa un bot, ESE puesto
   * no entrega nada. El premio no se recorre al de atrás. Solo cobra un
   * usuario real sentado en ese lugar. Grupos privados no pagan.
   */
  private async payoutGlobalPodium(snapshot: SeasonCloseSnapshot): Promise<void> {
    const seasonId = snapshot.season.id;
    for (const { members } of snapshot.groups) {
      const ranked = rankParticipants(members);
      for (const place of [1, 2, 3] as const) {
        const row = ranked[place - 1];
        if (!isPayablePodiumSeat(row)) continue;
        await this.chestPodium(row.userId, seasonId, place);
      }
    }
  }

  /** Cofres del podio (Oscar): 1º = 2 morados, 2º = 1 morado, 3º = 1 común. */
  private async chestPodium(userId: string, seasonId: string, place: PodiumPlace): Promise<void> {
    const p = podiumPayout(place);
    let n = 0;
    for (let i = 0; i < p.morado; i++) await this.chests.grant(userId, 'morado', 'liga', leaguePodiumChestKey(seasonId, place, n++));
    for (let i = 0; i < p.comun; i++) await this.chests.grant(userId, 'comun', 'liga', leaguePodiumChestKey(seasonId, place, n++));
  }

  /**
   * Quien entró a mitad de semana espera al lunes (spec 5.1): acá entra a Bronce.
   * Si todavía no hay temporada activa (primer lunes), se crea. Seguro de llamar
   * varias veces: solo sienta a quien no tiene lugar en una liga global activa.
   */
  async seatNewcomers(now = new Date()): Promise<number> {
    await this.repo.ensureAllLeagues();
    const bronze = (await this.repo.listAllLeagues()).find((l) => l.tier === BRONZE_TIER);
    if (!bronze) return 0;
    const since = new Date(now.getTime() - 14 * 24 * 3600_000).toISOString().slice(0, 10);
    const ids = await this.repo.listActiveUnseatedUserIds(since);
    if (ids.length === 0) return 0;
    let season = await this.repo.findActiveSeason(bronze.id);
    if (!season) {
      const start = new Date(now);
      start.setUTCHours(0, 0, 0, 0);
      start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7)); // lunes de esta semana
      season = await this.repo.createSeason(bronze.id, start, new Date(start.getTime() + WEEK_MS));
    }
    for (const chunk of chunkIds(ids.sort(), LEAGUE_GROUP_CAP)) {
      await this.repo.createGlobalGroupWithMembers(season.id, chunk);
    }
    await this.fillBots.execute();
    return ids.length;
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

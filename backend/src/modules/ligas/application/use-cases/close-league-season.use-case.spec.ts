import { CloseLeagueSeasonUseCase } from './close-league-season.use-case';
import { FillLeagueGroupsWithBotsUseCase } from './fill-league-groups-with-bots.use-case';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueResult,
  LeagueSeasonEntity,
} from '../../domain/league.entity';
import type { LeagueRepository } from '../../domain/league.repository.port';
import type { CoinsRepository } from '../../../coins/domain/coins.repository.port';
import { Currency } from '@prisma/client';

const unused = async (): Promise<never> => {
  throw new Error('not used in CloseLeagueSeason tests');
};

class MemoryLeagueRepo implements LeagueRepository {
  transitions: {
    userId: string;
    leagueSeasonId: string;
    leagueId: string;
    result: LeagueResult;
  }[] = [];
  private seq = 0;

  constructor(
    readonly leagues: LeagueEntity[],
    readonly seasons: LeagueSeasonEntity[],
    readonly groups: LeagueGroupEntity[],
    readonly participants: LeagueParticipantEntity[],
  ) {}

  findGlobalParticipation = unused;
  findPrivateParticipations = unused;
  listMembers = unused;
  findGroupByInviteCode = unused;
  isMember = unused;
  addRecoveredSeconds = unused;
  getLifetimeRecoveredSeconds = unused;
  addLifetimeRecoveredSeconds = unused;
  ensureBronzeGlobalSeat = unused;
  createPrivateGroup = unused;
  addMember = unused;

  async findSeasonCloseSnapshot(seasonId: string) {
    const season = this.seasons.find((s) => s.id === seasonId);
    if (!season) return null;
    const league = this.leagues.find((l) => l.id === season.leagueId)!;
    const groups = this.groups.filter((g) => g.leagueSeasonId === seasonId && g.type === 'global');
    return {
      season: { ...season },
      league,
      groups: groups.map((group) => ({
        group,
        members: this.participants.filter((p) => p.leagueGroupId === group.id),
      })),
    };
  }

  async applySeasonClose(input: {
    seasonId: string;
    participantResults: { id: string; result: LeagueResult }[];
    transitions: {
      userId: string;
      leagueSeasonId: string;
      leagueId: string;
      result: LeagueResult;
    }[];
  }) {
    const season = this.seasons.find((s) => s.id === input.seasonId);
    if (!season || season.status === 'closed') return 'already_closed';
    season.status = 'closed';
    for (const row of input.participantResults) {
      const p = this.participants.find((x) => x.id === row.id);
      if (p) p.result = row.result;
    }
    this.transitions.push(...input.transitions);
    return 'closed';
  }

  async listExpiredActiveSeasons(now: Date) {
    return this.seasons.filter((s) => s.status === 'active' && s.endsAt.getTime() <= now.getTime());
  }

  async listAllLeagues() {
    return [...this.leagues];
  }

  async findActiveSeason(leagueId: string) {
    return this.seasons.find((s) => s.leagueId === leagueId && s.status === 'active') ?? null;
  }

  async getLatestClosedSeasonWithMembers(leagueId: string) {
    const closed = this.seasons
      .filter((s) => s.leagueId === leagueId && s.status === 'closed')
      .sort((a, b) => b.endsAt.getTime() - a.endsAt.getTime());
    const season = closed[0];
    if (!season) return null;
    const league = this.leagues.find((l) => l.id === leagueId)!;
    const groups = this.groups.filter((g) => g.leagueSeasonId === season.id && g.type === 'global');
    return {
      season,
      league,
      members: this.participants.filter((p) => groups.some((g) => g.id === p.leagueGroupId)),
    };
  }

  async createSeason(leagueId: string, startsAt: Date, endsAt: Date) {
    const season: LeagueSeasonEntity = {
      id: `s-next-${++this.seq}`,
      leagueId,
      startsAt,
      endsAt,
      status: 'active',
    };
    this.seasons.push(season);
    return season;
  }

  async countSeasonParticipants(seasonId: string) {
    const gids = new Set(
      this.groups.filter((g) => g.leagueSeasonId === seasonId && g.type === 'global').map((g) => g.id),
    );
    return this.participants.filter((p) => gids.has(p.leagueGroupId)).length;
  }

  async createGlobalGroupWithMembers(seasonId: string, userIds: string[]) {
    const group: LeagueGroupEntity = {
      id: `g-next-${++this.seq}`,
      leagueSeasonId: seasonId,
      type: 'global',
      name: null,
      inviteCode: null,
      createdByUserId: null,
    };
    this.groups.push(group);
    const now = new Date();
    for (const userId of userIds) {
      this.participants.push({
        id: `p-next-${++this.seq}`,
        leagueGroupId: group.id,
        userId,
        isBot: false,
        recoveredSeconds: 0,
        lastSyncAt: now,
        result: null,
      });
    }
  }

  async listShortActiveGlobalGroups() {
    const activeIds = new Set(
      this.seasons.filter((s) => s.status === 'active').map((s) => s.id),
    );
    const result: { groupId: string; memberCount: number }[] = [];
    for (const g of this.groups) {
      if (g.type !== 'global' || !g.leagueSeasonId || !activeIds.has(g.leagueSeasonId)) continue;
      const memberCount = this.participants.filter((p) => p.leagueGroupId === g.id).length;
      if (memberCount < 15) result.push({ groupId: g.id, memberCount });
    }
    return result;
  }

  async addBotsToGroup(groupId: string, count: number) {
    const now = new Date();
    for (let i = 0; i < count; i++) {
      this.participants.push({
        id: `bot-${++this.seq}`,
        leagueGroupId: groupId,
        userId: null,
        isBot: true,
        recoveredSeconds: 0,
        lastSyncAt: now,
        result: null,
      });
    }
  }

  async listActiveBotsWithTier() {
    const activeIds = new Set(
      this.seasons.filter((s) => s.status === 'active').map((s) => s.id),
    );
    const out: { participantId: string; tier: number }[] = [];
    for (const p of this.participants) {
      if (!p.isBot) continue;
      const group = this.groups.find((g) => g.id === p.leagueGroupId);
      if (!group?.leagueSeasonId || !activeIds.has(group.leagueSeasonId)) continue;
      const season = this.seasons.find((s) => s.id === group.leagueSeasonId);
      const league = this.leagues.find((l) => l.id === season?.leagueId);
      if (!league) continue;
      out.push({ participantId: p.id, tier: league.tier });
    }
    return out;
  }

  async bumpRecoveredSeconds(participantId: string, delta: number) {
    const p = this.participants.find((x) => x.id === participantId);
    if (p) p.recoveredSeconds += delta;
  }
}

function league(partial: Partial<LeagueEntity> & Pick<LeagueEntity, 'id' | 'name'>): LeagueEntity {
  return {
    tier: 2,
    allowsPromotion: true,
    allowsDemotion: true,
    ...partial,
  };
}

function buildNinePlayerSeason(opts: {
  league: LeagueEntity;
  endsAt?: Date;
}): {
  repo: MemoryLeagueRepo;
  seasonId: string;
} {
  const endsAt = opts.endsAt ?? new Date('2026-09-07T00:00:00.000Z');
  const startsAt = new Date(endsAt.getTime() - 7 * 24 * 60 * 60 * 1000);
  const season: LeagueSeasonEntity = {
    id: 'season-1',
    leagueId: opts.league.id,
    startsAt,
    endsAt,
    status: 'active',
  };
  const group: LeagueGroupEntity = {
    id: 'g1',
    leagueSeasonId: season.id,
    type: 'global',
    name: null,
    inviteCode: null,
    createdByUserId: null,
  };
  const participants: LeagueParticipantEntity[] = Array.from({ length: 9 }, (_, i) => ({
    id: `p${i + 1}`,
    leagueGroupId: 'g1',
    userId: `u${i + 1}`,
    isBot: false,
    recoveredSeconds: (9 - i) * 10,
    lastSyncAt: startsAt,
    result: null,
  }));
  const repo = new MemoryLeagueRepo([opts.league], [season], [group], participants);
  return { repo, seasonId: season.id };
}

function fakeCoins(): CoinsRepository & {
  movimientos: { userId: string; currency: string; delta: number; key: string }[];
} {
  const claves = new Set<string>();
  const movimientos: { userId: string; currency: string; delta: number; key: string }[] = [];
  return {
    movimientos,
    balances: async () => ({ geckcoin: 0, gcoin: 0 }),
    hasEntry: async (_u, k) => claves.has(`${_u}:${k}`),
    entryDelta: async () => null,
    credit: async (i) => {
      const id = `${i.userId}:${i.idempotencyKey}`;
      if (claves.has(id)) return { applied: false, balances: { geckcoin: 0, gcoin: 0 } };
      claves.add(id);
      movimientos.push({ userId: i.userId, currency: i.currency, delta: i.delta, key: i.idempotencyKey });
      return { applied: true, balances: { geckcoin: 0, gcoin: 0 } };
    },
  };
}

function closeUc(repo: MemoryLeagueRepo, coins = fakeCoins()) {
  return {
    uc: new CloseLeagueSeasonUseCase(repo, new FillLeagueGroupsWithBotsUseCase(repo), coins),
    coins,
  };
}

function seasonWithBots(botUserIds: string[]) {
  const { repo, seasonId } = buildNinePlayerSeason({
    league: league({
      id: 'bronce',
      name: 'Bronce',
      tier: 1,
      allowsPromotion: true,
      allowsDemotion: false,
    }),
  });
  for (const userId of botUserIds) {
    const row = repo.participants.find((p) => p.userId === userId);
    if (!row) throw new Error(`no está ${userId}`);
    row.userId = null;
    row.isBot = true;
  }
  const coins = fakeCoins();
  return { repo, seasonId, coins };
}

describe('CloseLeagueSeasonUseCase', () => {
  it('caso normal: 3 promoted, 3 demoted, 3 stayed, reseat a 0 segundos', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({ id: 'plata', name: 'Plata', tier: 2 }),
    });
    const { uc } = closeUc(repo);
    const report = await uc.execute(seasonId);

    expect(report.noop).toBe(false);
    expect(report).toMatchObject({ promoted: 3, demoted: 3, stayed: 3 });
    expect(repo.transitions.map((t) => t.result).sort()).toEqual([
      'demoted',
      'demoted',
      'demoted',
      'promoted',
      'promoted',
      'promoted',
      'stayed',
      'stayed',
      'stayed',
    ]);
    expect(repo.seasons.find((s) => s.id === seasonId)?.status).toBe('closed');

    const next = repo.seasons.find((s) => s.id !== seasonId);
    expect(next?.status).toBe('active');
    const nextMembers = repo.participants.filter((p) =>
      repo.groups.some((g) => g.id === p.leagueGroupId && g.leagueSeasonId === next?.id),
    );
    expect(nextMembers.filter((p) => !p.isBot)).toHaveLength(9);
    expect(nextMembers.filter((p) => p.isBot)).toHaveLength(6);
    expect(nextMembers).toHaveLength(15);
    expect(nextMembers.every((p) => p.recoveredSeconds === 0 && p.result === null)).toBe(true);
  });

  it('Bronce: nobody is demoted', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({
        id: 'bronce',
        name: 'Bronce',
        tier: 1,
        allowsPromotion: true,
        allowsDemotion: false,
      }),
    });
    const report = await closeUc(repo).uc.execute(seasonId);
    expect(report).toMatchObject({ promoted: 3, demoted: 0, stayed: 6, noop: false });
    expect(repo.transitions.filter((t) => t.result === 'demoted')).toHaveLength(0);
  });

  it('Maestro: nobody is promoted', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({
        id: 'maestro',
        name: 'Maestro',
        tier: 5,
        allowsPromotion: false,
        allowsDemotion: true,
      }),
    });
    const report = await closeUc(repo).uc.execute(seasonId);
    expect(report).toMatchObject({ promoted: 0, demoted: 3, stayed: 6, noop: false });
    expect(repo.transitions.filter((t) => t.result === 'promoted')).toHaveLength(0);
  });

  it('segunda ejecución sobre la misma temporada es no-op', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({ id: 'plata', name: 'Plata' }),
    });
    const { uc } = closeUc(repo);
    await uc.execute(seasonId);
    const seasonsAfterFirst = repo.seasons.length;
    const transitionsAfterFirst = repo.transitions.length;
    const membersAfterFirst = repo.participants.length;

    const second = await uc.execute(seasonId);
    expect(second.noop).toBe(true);
    expect(second).toMatchObject({ promoted: 0, demoted: 0, stayed: 0 });
    expect(repo.seasons).toHaveLength(seasonsAfterFirst);
    expect(repo.transitions).toHaveLength(transitionsAfterFirst);
    expect(repo.participants).toHaveLength(membersAfterFirst);
  });

  it('Bronce paga el podio: 1º 10 geck+10 gcoin, 2º 25 geck, 3º 10 geck', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({
        id: 'bronce',
        name: 'Bronce',
        tier: 1,
        allowsPromotion: true,
        allowsDemotion: false,
      }),
    });
    const { uc, coins } = closeUc(repo);
    await uc.execute(seasonId);

    const byUser = (id: string) => coins.movimientos.filter((m) => m.userId === id);
    expect(byUser('u1')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ currency: Currency.geckcoin, delta: 10 }),
        expect.objectContaining({ currency: Currency.gcoin, delta: 10 }),
      ]),
    );
    expect(byUser('u2')).toEqual([expect.objectContaining({ currency: Currency.geckcoin, delta: 25 })]);
    expect(byUser('u3')).toEqual([expect.objectContaining({ currency: Currency.geckcoin, delta: 10 })]);
    expect(byUser('u4')).toEqual([]);
  });

  it('Plata suma +2 y un segundo cierre no duplica el premio', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({ id: 'plata', name: 'Plata', tier: 2 }),
    });
    const { uc, coins } = closeUc(repo);
    await uc.execute(seasonId);
    await uc.execute(seasonId);

    expect(coins.movimientos.filter((m) => m.userId === 'u1')).toHaveLength(2);
    expect(coins.movimientos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: 'u1', currency: Currency.geckcoin, delta: 12 }),
        expect.objectContaining({ userId: 'u1', currency: Currency.gcoin, delta: 12 }),
        expect.objectContaining({ userId: 'u2', currency: Currency.geckcoin, delta: 27 }),
        expect.objectContaining({ userId: 'u3', currency: Currency.geckcoin, delta: 12 }),
      ]),
    );
  });

  it('bot en 1º: ese puesto no paga; 2º y 3º reales cobran su propio premio', async () => {
    const { repo, seasonId, coins } = seasonWithBots(['u1']);
    await closeUc(repo, coins).uc.execute(seasonId);

    expect(coins.movimientos.some((m) => m.currency === Currency.gcoin)).toBe(false);
    expect(coins.movimientos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: 'u2', currency: Currency.geckcoin, delta: 25 }),
        expect.objectContaining({ userId: 'u3', currency: Currency.geckcoin, delta: 10 }),
      ]),
    );
    expect(coins.movimientos.some((m) => m.userId === 'u2' && m.delta === 10)).toBe(false);
  });

  it('bot en 2º: ese puesto no paga; 1º y 3º reales cobran', async () => {
    const { repo, seasonId, coins } = seasonWithBots(['u2']);
    await closeUc(repo, coins).uc.execute(seasonId);

    expect(coins.movimientos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: 'u1', currency: Currency.geckcoin, delta: 10 }),
        expect.objectContaining({ userId: 'u1', currency: Currency.gcoin, delta: 10 }),
        expect.objectContaining({ userId: 'u3', currency: Currency.geckcoin, delta: 10 }),
      ]),
    );
    expect(coins.movimientos.some((m) => m.delta === 25)).toBe(false);
    expect(coins.movimientos.some((m) => m.userId === 'u2')).toBe(false);
  });

  it('bot en 3º: ese puesto no paga; 1º y 2º reales cobran', async () => {
    const { repo, seasonId, coins } = seasonWithBots(['u3']);
    await closeUc(repo, coins).uc.execute(seasonId);

    expect(coins.movimientos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: 'u1', currency: Currency.geckcoin, delta: 10 }),
        expect.objectContaining({ userId: 'u1', currency: Currency.gcoin, delta: 10 }),
        expect.objectContaining({ userId: 'u2', currency: Currency.geckcoin, delta: 25 }),
      ]),
    );
    expect(coins.movimientos.some((m) => m.userId === 'u3')).toBe(false);
    expect(coins.movimientos.filter((m) => m.currency === Currency.geckcoin && m.delta === 10)).toHaveLength(1);
  });

  it('bots en 1º, 2º y 3º: el podio no entrega nada', async () => {
    const { repo, seasonId, coins } = seasonWithBots(['u1', 'u2', 'u3']);
    await closeUc(repo, coins).uc.execute(seasonId);
    expect(coins.movimientos).toEqual([]);
  });
});

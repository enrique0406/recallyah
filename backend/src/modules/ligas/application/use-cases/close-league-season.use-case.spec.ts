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
        recoveredSeconds: 0, xp: 0,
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
        recoveredSeconds: 0, xp: 0,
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

  async bumpXp(participantId: string, delta: number) {
    const p = this.participants.find((x) => x.id === participantId);
    if (p) p.xp += delta;
  }

  async setXp(participantId: string, xp: number) {
    const p = this.participants.find((x) => x.id === participantId);
    if (p) p.xp = xp;
  }

  async ensureAllLeagues() {}

  async profilesOf() {
    return new Map<string, { name: string | null; avatar: string | null }>();
  }

  async listActiveUnseatedUserIds() {
    return [];
  }

  async filterActiveUserIds(userIds: string[]) {
    return userIds;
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
    recoveredSeconds: (9 - i) * 10, xp: (9 - i) * 10,
    lastSyncAt: startsAt,
    result: null,
  }));
  const repo = new MemoryLeagueRepo([opts.league], [season], [group], participants);
  return { repo, seasonId: season.id };
}

// Cofres del podio (Oscar, 15 oct): idempotente por clave, como el servicio real.
function fakeChests() {
  const claves = new Set<string>();
  const cofres: { userId: string; kind: 'comun' | 'morado'; key: string }[] = [];
  return {
    cofres,
    grant: async (userId: string, kind: 'comun' | 'morado', _source: string, key: string) => {
      if (claves.has(`${userId}:${key}`)) return null;
      claves.add(`${userId}:${key}`);
      cofres.push({ userId, kind, key });
      return { id: key, kind };
    },
  };
}

function closeUc(repo: MemoryLeagueRepo, chests = fakeChests()) {
  return {
    uc: new CloseLeagueSeasonUseCase(repo, new FillLeagueGroupsWithBotsUseCase(repo), chests as never),
    chests,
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
  const chests = fakeChests();
  return { repo, seasonId, chests };
}

describe('CloseLeagueSeasonUseCase.catchUp (servidor caído el lunes)', () => {
  it('temporada vencida hace semanas: la cierra y abre la de ESTA semana (lunes), no otra vencida', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({
      league: league({ id: 'bronce', name: 'Bronce', tier: 1, allowsPromotion: true, allowsDemotion: false }),
      endsAt: new Date('2026-10-19T00:00:00.000Z'),
    });
    const { uc } = closeUc(repo);
    const miercoles = new Date('2026-10-28T15:00:00.000Z');
    jest.useFakeTimers().setSystemTime(miercoles);
    try {
      const r = await uc.catchUp(miercoles);
      expect(r.closed).toBe(1);
      expect(repo.seasons.find((s) => s.id === seasonId)?.status).toBe('closed');
      const vigente = repo.seasons.find((s) => s.status === 'active')!;
      expect(vigente.startsAt.toISOString()).toBe('2026-10-26T00:00:00.000Z');
      expect(vigente.endsAt.toISOString()).toBe('2026-11-02T00:00:00.000Z');
    } finally {
      jest.useRealTimers();
    }
  });

  it('con una temporada vigente no hace nada (nadie entra a mitad de semana) y es idempotente', async () => {
    const { repo } = buildNinePlayerSeason({
      league: league({ id: 'bronce', name: 'Bronce', tier: 1, allowsPromotion: true, allowsDemotion: false }),
      endsAt: new Date('2026-11-02T00:00:00.000Z'),
    });
    const { uc } = closeUc(repo);
    const miercoles = new Date('2026-10-28T15:00:00.000Z');
    const antes = repo.seasons.length;
    expect(await uc.catchUp(miercoles)).toEqual({ closed: 0, seated: 0 });
    expect(await uc.catchUp(miercoles)).toEqual({ closed: 0, seated: 0 });
    expect(repo.seasons).toHaveLength(antes);
  });
});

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

  it('podio en cofres: 1º 2 morados, 2º 1 morado, 3º 1 común; el resto nada', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({ league: league({ id: 'plata', name: 'Plata', tier: 2 }) });
    const { uc, chests } = closeUc(repo);
    await uc.execute(seasonId);
    const de = (id: string) => chests.cofres.filter((c) => c.userId === id).map((c) => c.kind);
    expect(de('u1')).toEqual(['morado', 'morado']);
    expect(de('u2')).toEqual(['morado']);
    expect(de('u3')).toEqual(['comun']);
    expect(de('u4')).toEqual([]);
  });

  it('un segundo cierre no duplica los cofres', async () => {
    const { repo, seasonId } = buildNinePlayerSeason({ league: league({ id: 'plata', name: 'Plata', tier: 2 }) });
    const { uc, chests } = closeUc(repo);
    await uc.execute(seasonId);
    await uc.execute(seasonId);
    expect(chests.cofres).toHaveLength(4);
  });

  it('bot en 1º: ese puesto no paga; 2º y 3º reales cobran su propio premio', async () => {
    const { repo, seasonId, chests } = seasonWithBots(['u1']);
    await closeUc(repo, chests).uc.execute(seasonId);
    expect(chests.cofres.map((c) => [c.userId, c.kind])).toEqual([
      ['u2', 'morado'],
      ['u3', 'comun'],
    ]);
  });

  it('bots en 1º, 2º y 3º: el podio no entrega nada', async () => {
    const { repo, seasonId, chests } = seasonWithBots(['u1', 'u2', 'u3']);
    await closeUc(repo, chests).uc.execute(seasonId);
    expect(chests.cofres).toEqual([]);
  });
});

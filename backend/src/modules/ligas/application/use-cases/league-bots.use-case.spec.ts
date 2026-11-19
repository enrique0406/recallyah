import { AdvanceBotProgressUseCase } from './advance-bot-progress.use-case';
import { FillLeagueGroupsWithBotsUseCase } from './fill-league-groups-with-bots.use-case';
import { BOT_HOURLY_SECONDS, BOT_HOURLY_XP, rollBotHourlySeconds, rollBotHourlyXp } from '../../domain/bot-progress';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from '../../domain/league.entity';
import type { LeagueRepository } from '../../domain/league.repository.port';

const unused = async (): Promise<never> => {
  throw new Error('not used in bot tests');
};

class BotMemoryRepo implements LeagueRepository {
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
  findSeasonCloseSnapshot = unused;
  applySeasonClose = unused;
  listExpiredActiveSeasons = unused;
  async listAllLeagues() {
    return [...this.leagues];
  }
  findActiveSeason = unused;
  getLatestClosedSeasonWithMembers = unused;
  createSeason = unused;
  countSeasonParticipants = unused;
  createGlobalGroupWithMembers = unused;

  async listShortActiveGlobalGroups() {
    const active = new Set(this.seasons.filter((s) => s.status === 'active').map((s) => s.id));
    const out: { groupId: string; memberCount: number }[] = [];
    for (const g of this.groups) {
      if (g.type !== 'global' || !g.leagueSeasonId || !active.has(g.leagueSeasonId)) continue;
      const memberCount = this.participants.filter((p) => p.leagueGroupId === g.id).length;
      if (memberCount < 15) out.push({ groupId: g.id, memberCount });
    }
    return out;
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
    const active = new Set(this.seasons.filter((s) => s.status === 'active').map((s) => s.id));
    const out: { participantId: string; tier: number }[] = [];
    for (const p of this.participants) {
      if (!p.isBot) continue;
      const g = this.groups.find((x) => x.id === p.leagueGroupId);
      const s = this.seasons.find((x) => x.id === g?.leagueSeasonId);
      const l = this.leagues.find((x) => x.id === s?.leagueId);
      if (!s || s.status !== 'active' || !l || !g || !active.has(s.id)) continue;
      out.push({ participantId: p.id, tier: l.tier });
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

function fixture(members: LeagueParticipantEntity[]) {
  const league: LeagueEntity = {
    id: 'bronce',
    name: 'Bronce',
    tier: 1,
    allowsPromotion: true,
    allowsDemotion: false,
  };
  const season: LeagueSeasonEntity = {
    id: 's1',
    leagueId: league.id,
    startsAt: new Date('2026-09-07T00:00:00.000Z'),
    endsAt: new Date('2026-09-14T00:00:00.000Z'),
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
  return new BotMemoryRepo([league], [season], [group], members);
}

function human(id: string, seconds = 10): LeagueParticipantEntity {
  return {
    id,
    leagueGroupId: 'g1',
    userId: id,
    isBot: false,
    recoveredSeconds: seconds, xp: seconds,
    lastSyncAt: new Date(),
    result: null,
  };
}

describe('FillLeagueGroupsWithBotsUseCase', () => {
  it('rellena un grupo de 10 reales con 5 bots', async () => {
    const repo = fixture(Array.from({ length: 10 }, (_, i) => human(`u${i + 1}`)));
    const report = await new FillLeagueGroupsWithBotsUseCase(repo).execute();
    expect(report).toEqual({ groups: 1, added: 5 });
    expect(repo.participants.filter((p) => !p.isBot)).toHaveLength(10);
    expect(repo.participants.filter((p) => p.isBot)).toHaveLength(5);
    expect(repo.participants.filter((p) => p.isBot).every((p) => p.recoveredSeconds === 0 && p.userId === null)).toBe(
      true,
    );
    expect(repo.participants).toHaveLength(15);
  });

  it('rellena un grupo vacío recién creado con 15 bots', async () => {
    const repo = fixture([]);
    const report = await new FillLeagueGroupsWithBotsUseCase(repo).execute();
    expect(report).toEqual({ groups: 1, added: 15 });
    expect(repo.participants).toHaveLength(15);
    expect(repo.participants.every((p) => p.isBot && p.recoveredSeconds === 0)).toBe(true);
  });
});

describe('AdvanceBotProgressUseCase', () => {
  it('no toca participantes con isBot=false', async () => {
    const repo = fixture([
      human('u1', 100),
      {
        id: 'b1',
        leagueGroupId: 'g1',
        userId: null,
        isBot: true,
        recoveredSeconds: 0, xp: 0,
        lastSyncAt: new Date(),
        result: null,
      },
    ]);
    await new AdvanceBotProgressUseCase(repo).execute(() => 0);
    // Las ligas compiten por XP: solo el bot sube; la persona no se toca.
    expect(repo.participants.find((p) => p.id === 'u1')?.xp).toBe(100);
    const [min] = BOT_HOURLY_XP[1];
    expect(repo.participants.find((p) => p.id === 'b1')?.xp).toBe(min);
  });
});

describe('rollBotHourlyXp', () => {
  it('cae dentro del rango del tier', () => {
    const [min, max] = BOT_HOURLY_XP[5];
    expect(rollBotHourlyXp(5, () => 0)).toBe(min);
    expect(rollBotHourlyXp(5, () => 0.999)).toBe(max);
  });
});

describe('rollBotHourlySeconds', () => {
  it('cae dentro del rango del tier', () => {
    const [min, max] = BOT_HOURLY_SECONDS[5];
    expect(rollBotHourlySeconds(5, () => 0)).toBe(min);
    expect(rollBotHourlySeconds(5, () => 0.999)).toBe(max);
  });
});

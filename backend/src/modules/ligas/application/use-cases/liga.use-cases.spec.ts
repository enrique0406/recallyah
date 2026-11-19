import { nearbyOf, rankParticipants } from '../../domain/ranking';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from '../../domain/league.entity';
import type { LeagueRepository } from '../../domain/league.repository.port';
import { applyTierMultiplier, tierMultiplier } from '../../domain/league.constants';
import {
  CreatePrivateLeagueUseCase,
  GetMyLeagueStatusUseCase,
  JoinPrivateLeagueUseCase,
  SyncRecoveredTimeUseCase,
} from './liga.use-cases';

function league(partial: Partial<LeagueEntity> = {}): LeagueEntity {
  return {
    id: 'l1',
    name: 'Bronce',
    tier: 1,
    allowsPromotion: true,
    allowsDemotion: false,
    ...partial,
  };
}

function p(
  id: string,
  userId: string | null,
  recoveredSeconds: number,
): LeagueParticipantEntity {
  return {
    id,
    leagueGroupId: 'g1',
    userId,
    isBot: !userId,
    recoveredSeconds,
    // En los tests la tabla ordena por XP: se usa la misma cifra.
    xp: recoveredSeconds,
    lastSyncAt: new Date(),
    result: null,
  };
}

describe('rankParticipants / nearbyOf', () => {
  it('ordena por recoveredSeconds y deja 2 arriba y 2 abajo', () => {
    const members = [
      p('a', 'u1', 10),
      p('b', 'u2', 40),
      p('c', 'u3', 30),
      p('d', 'u4', 20),
      p('e', 'u5', 5),
    ];
    const ranked = rankParticipants(members);
    expect(ranked.map((r) => r.userId)).toEqual(['u2', 'u3', 'u4', 'u1', 'u5']);
    expect(nearbyOf(ranked, 'u4').map((r) => r.userId)).toEqual(['u2', 'u3', 'u1', 'u5']);
    expect(nearbyOf(ranked, 'u2').map((r) => r.userId)).toEqual(['u3', 'u4']);
  });
});

function group(partial: Partial<LeagueGroupEntity> = {}): LeagueGroupEntity {
  return {
    id: 'g1',
    leagueSeasonId: 's1',
    type: 'global',
    name: null,
    inviteCode: null,
    createdByUserId: null,
    ...partial,
  };
}

function fakeRepo(overrides: Partial<LeagueRepository> = {}): LeagueRepository {
  return {
    findGlobalParticipation: async () => null,
    findPrivateParticipations: async () => [],
    listMembers: async () => [],
    findGroupByInviteCode: async () => null,
    isMember: async () => false,
    addRecoveredSeconds: async (id, delta) => p(id, 'u1', delta),
    getLifetimeRecoveredSeconds: async () => 0,
    addLifetimeRecoveredSeconds: async (_u, delta) => delta,
    ensureBronzeGlobalSeat: async () => p('new', 'u1', 0),
    createPrivateGroup: async () =>
      group({ type: 'private', leagueSeasonId: null, name: 'Amigos', inviteCode: 'ABC234' }),
    addMember: async () => p('m1', 'u1', 0),
    findSeasonCloseSnapshot: async () => null,
    applySeasonClose: async () => 'already_closed',
    listExpiredActiveSeasons: async () => [],
    listAllLeagues: async () => [],
    findActiveSeason: async () => null,
    getLatestClosedSeasonWithMembers: async () => null,
    createSeason: async () => {
      throw new Error('not stubbed');
    },
    countSeasonParticipants: async () => 0,
    createGlobalGroupWithMembers: async () => undefined,
    listShortActiveGlobalGroups: async () => [],
    addBotsToGroup: async () => undefined,
    listActiveBotsWithTier: async () => [],
    bumpRecoveredSeconds: async () => undefined,
    bumpXp: async () => undefined,
    setXp: async () => undefined,
    ensureAllLeagues: async () => undefined,
    profilesOf: async () => new Map(),
    listActiveUnseatedUserIds: async () => [],
    filterActiveUserIds: async (ids: string[]) => ids,
    ...overrides,
  };
}

describe('GetMyLeagueStatusUseCase', () => {
  it('devuelve la liga global y las privadas a la vez', async () => {
    const league: LeagueEntity = {
      id: 'l1',
      name: 'Bronce',
      tier: 1,
      allowsPromotion: true,
      allowsDemotion: false,
    };
    const season: LeagueSeasonEntity = {
      id: 's1',
      leagueId: 'l1',
      startsAt: new Date(),
      endsAt: new Date(),
      status: 'active',
    };
    const uc = new GetMyLeagueStatusUseCase(
      { syncUser: async () => undefined } as never,
      fakeRepo({
        findGlobalParticipation: async () => ({
          participant: p('d', 'u4', 20),
          group: group(),
          season,
          league,
        }),
        findPrivateParticipations: async () => [
          {
            participant: p('priv', 'u4', 8),
            group: group({
              id: 'gp',
              type: 'private',
              leagueSeasonId: null,
              name: 'Los geckos',
              inviteCode: 'ABC234',
            }),
          },
        ],
        listMembers: async (groupId) =>
          groupId === 'gp'
            ? [p('priv', 'u4', 8)]
            : [
                p('a', 'u1', 10),
                p('b', 'u2', 40),
                p('c', 'u3', 30),
                p('d', 'u4', 20),
                p('e', 'u5', 5),
              ],
      }),
    );
    const status = await uc.execute('u4');
    expect(status.global?.league?.name).toBe('Bronce');
    expect(status.global?.me?.rank).toBe(3);
    expect(status.lifetimeRecoveredSeconds).toBe(0);
    expect(status.global?.ranking.map((n) => n.userId)).toEqual(['u2', 'u3', 'u4', 'u1', 'u5']);
    expect(status.global?.nearby.map((n) => n.userId)).toEqual(['u2', 'u3', 'u4', 'u1', 'u5']);
    expect(status.privates).toHaveLength(1);
    expect(status.privates[0].group.name).toBe('Los geckos');
    expect(status.privates[0].league).toBeNull();
    expect(status.global?.hoursReset).toBe('weekly');
    expect(status.global?.payouts).toEqual([
      { place: 1, morado: 2, comun: 0 },
      { place: 2, morado: 1, comun: 0 },
      { place: 3, morado: 0, comun: 1 },
    ]);
    expect(status.privates[0].hoursReset).toBe('never');
    expect(status.privates[0].payouts).toEqual([]);
  });
});

describe('tierMultiplier / applyTierMultiplier', () => {
  it('Bronce x1.0 … Maestro x1.4, redondea el delta aplicado', () => {
    expect(tierMultiplier(1)).toBe(1);
    expect(tierMultiplier(2)).toBeCloseTo(1.1);
    expect(tierMultiplier(5)).toBeCloseTo(1.4);
    expect(applyTierMultiplier(10, 1)).toBe(10);
    expect(applyTierMultiplier(10, 2)).toBe(11);
    expect(applyTierMultiplier(10, 5)).toBe(14);
    expect(applyTierMultiplier(5, 2)).toBe(6);
  });
});

describe('SyncRecoveredTimeUseCase', () => {
  it('suma el delta a la global y a cada privada, sin crear Bronce de más', async () => {
    const deltas: Record<string, number> = {};
    let lifetime = 0;
    let ensured = false;
    const uc = new SyncRecoveredTimeUseCase(
      fakeRepo({
        findGlobalParticipation: async () => ({
          participant: p('glob', 'u1', 4),
          group: group(),
          season: {
            id: 's1',
            leagueId: 'l1',
            startsAt: new Date(),
            endsAt: new Date(),
            status: 'active',
          },
          league: league(),
        }),
        findPrivateParticipations: async () => [
          {
            participant: p('priv', 'u1', 4),
            group: group({ type: 'private', leagueSeasonId: null }),
          },
        ],
        addRecoveredSeconds: async (id, delta) => {
          deltas[id] = delta;
          return p(id, 'u1', 4 + delta);
        },
        addLifetimeRecoveredSeconds: async (_u, delta) => {
          lifetime += delta;
          return lifetime;
        },
        ensureBronzeGlobalSeat: async () => {
          ensured = true;
          return p('new', 'u1', 0);
        },
      }),
    );
    const out = await uc.execute('u1', 10);
    expect(ensured).toBe(false);
    expect(lifetime).toBe(10);
    expect(Object.keys(deltas).sort()).toEqual(['glob', 'priv']);
    expect(deltas.glob).toBe(10);
    expect(deltas.priv).toBe(10);
    expect(out.updated).toBe(2);
  });

  it('aplica el multiplicador solo a la global (Plata 10 → 11 / privada 10)', async () => {
    const deltas: Record<string, number> = {};
    const uc = new SyncRecoveredTimeUseCase(
      fakeRepo({
        findGlobalParticipation: async () => ({
          participant: p('glob', 'u1', 4),
          group: group(),
          season: {
            id: 's1',
            leagueId: 'l1',
            startsAt: new Date(),
            endsAt: new Date(),
            status: 'active',
          },
          league: league({ name: 'Plata', tier: 2 }),
        }),
        findPrivateParticipations: async () => [
          {
            participant: p('priv', 'u1', 4),
            group: group({ type: 'private', leagueSeasonId: null }),
          },
        ],
        addRecoveredSeconds: async (id, delta) => {
          deltas[id] = delta;
          return p(id, 'u1', 4 + delta);
        },
        addLifetimeRecoveredSeconds: async (_u, delta) => delta,
      }),
    );
    const out = await uc.execute('u1', 10);
    expect(deltas.glob).toBe(11);
    expect(deltas.priv).toBe(10);
    expect(out.updated).toBe(2);
  });

  it('NO sienta a mitad de semana: espera al lunes (spec 5.1)', async () => {
    const uc = new SyncRecoveredTimeUseCase(fakeRepo());
    const out = await uc.execute('u1', 3);
    expect(out.updated).toBe(0);
  });
});

describe('CreatePrivateLeagueUseCase', () => {
  it('persiste el name recortado en el grupo', async () => {
    let saved: string | undefined;
    const uc = new CreatePrivateLeagueUseCase(
      fakeRepo({
        createPrivateGroup: async (_userId, _code, name) => {
          saved = name;
          return group({
            type: 'private',
            leagueSeasonId: null,
            name,
            inviteCode: 'ABC234',
          });
        },
      }),
    );
    const out = await uc.execute('u1', '  Casa  ');
    expect(saved).toBe('Casa');
    expect(out.group.name).toBe('Casa');
  });
});

describe('JoinPrivateLeagueUseCase', () => {
  it('no duplica si ya es miembro', async () => {
    let added = false;
    const uc = new JoinPrivateLeagueUseCase(
      fakeRepo({
        findGroupByInviteCode: async () =>
          group({ type: 'private', leagueSeasonId: null, inviteCode: 'ABC234' }),
        isMember: async () => true,
        addMember: async () => {
          added = true;
          return p('m1', 'u1', 0);
        },
      }),
    );
    const out = await uc.execute('u1', 'abc234');
    expect(out.alreadyMember).toBe(true);
    expect(added).toBe(false);
  });
});

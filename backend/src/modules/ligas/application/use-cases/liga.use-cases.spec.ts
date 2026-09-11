import { nearbyOf, rankParticipants } from '../../domain/ranking';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from '../../domain/league.entity';
import type { LeagueRepository } from '../../domain/league.repository.port';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  CreatePrivateLeagueUseCase,
  GetMyLeagueStatusUseCase,
  JoinPrivateLeagueUseCase,
  RemoveMemberFromPrivateLeagueUseCase,
  SyncRecoveredTimeUseCase,
} from './liga.use-cases';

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
    findLatestPrivateParticipation: async () => null,
    listMembers: async () => [],
    findGroupByInviteCode: async () => null,
    isMember: async () => false,
    addRecoveredSeconds: async (id, delta) => p(id, 'u1', delta),
    ensureBronzeGlobalSeat: async () => p('new', 'u1', 0),
    createPrivateGroup: async () =>
      group({ type: 'private', leagueSeasonId: null, name: 'Amigos', inviteCode: 'ABC234' }),
    addMember: async () => p('m1', 'u1', 0),
    findGroupById: async () => null,
    removeMember: async () => false,
    ...overrides,
  };
}

describe('GetMyLeagueStatusUseCase', () => {
  it('prioriza el grupo global y arma nearby sin incluirse', async () => {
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
      fakeRepo({
        findGlobalParticipation: async () => ({
          participant: p('d', 'u4', 20),
          group: group(),
          season,
          league,
        }),
        listMembers: async () => [
          p('a', 'u1', 10),
          p('b', 'u2', 40),
          p('c', 'u3', 30),
          p('d', 'u4', 20),
          p('e', 'u5', 5),
        ],
      }),
    );
    const status = await uc.execute('u4');
    expect(status.league?.name).toBe('Bronce');
    expect(status.me?.rank).toBe(3);
    expect(status.nearby.map((n) => n.userId)).toEqual(['u2', 'u3', 'u1', 'u5']);
  });

  it('incluye el name del grupo cuando la liga activa es privada', async () => {
    const uc = new GetMyLeagueStatusUseCase(
      fakeRepo({
        findLatestPrivateParticipation: async () => ({
          participant: p('d', 'u4', 20),
          group: group({
            type: 'private',
            leagueSeasonId: null,
            name: 'Los geckos',
            inviteCode: 'ABC234',
          }),
        }),
        listMembers: async () => [p('d', 'u4', 20)],
      }),
    );
    const status = await uc.execute('u4');
    expect(status.league).toBeNull();
    expect(status.group?.type).toBe('private');
    expect(status.group?.name).toBe('Los geckos');
  });
});

describe('SyncRecoveredTimeUseCase', () => {
  it('no crea Bronce si ya hay una privada activa', async () => {
    let ensured = false;
    const uc = new SyncRecoveredTimeUseCase(
      fakeRepo({
        findLatestPrivateParticipation: async () => ({
          participant: p('priv', 'u1', 4),
          group: group({ type: 'private', leagueSeasonId: null }),
        }),
        addRecoveredSeconds: async (id, delta) => p(id, 'u1', 4 + delta),
        ensureBronzeGlobalSeat: async () => {
          ensured = true;
          return p('new', 'u1', 0);
        },
      }),
    );
    const out = await uc.execute('u1', 10);
    expect(ensured).toBe(false);
    expect(out.id).toBe('priv');
    expect(out.recoveredSeconds).toBe(14);
  });

  it('sienta en Bronce si nunca tuvo liga', async () => {
    const uc = new SyncRecoveredTimeUseCase(fakeRepo());
    const out = await uc.execute('u1', 3);
    expect(out.id).toBe('new');
    expect(out.recoveredSeconds).toBe(3);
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

describe('RemoveMemberFromPrivateLeagueUseCase', () => {
  const privateGroup = group({
    id: 'g-priv',
    type: 'private',
    leagueSeasonId: null,
    name: 'Los geckos',
    createdByUserId: 'host',
  });

  it('anfitrión saca a alguien', async () => {
    let removed: { groupId: string; userId: string } | null = null;
    const uc = new RemoveMemberFromPrivateLeagueUseCase(
      fakeRepo({
        findGroupById: async () => privateGroup,
        removeMember: async (groupId, userId) => {
          removed = { groupId, userId };
          return true;
        },
      }),
    );
    await expect(uc.execute('host', 'g-priv', 'guest')).resolves.toEqual({ ok: true });
    expect(removed).toEqual({ groupId: 'g-priv', userId: 'guest' });
  });

  it('alguien que no es anfitrión intenta sacar a otro → Forbidden', async () => {
    let removed = false;
    const uc = new RemoveMemberFromPrivateLeagueUseCase(
      fakeRepo({
        findGroupById: async () => privateGroup,
        removeMember: async () => {
          removed = true;
          return true;
        },
      }),
    );
    await expect(uc.execute('guest', 'g-priv', 'otro')).rejects.toBeInstanceOf(ForbiddenException);
    expect(removed).toBe(false);
  });

  it('anfitrión intenta sacarse a sí mismo → rechazado', async () => {
    let removed = false;
    const uc = new RemoveMemberFromPrivateLeagueUseCase(
      fakeRepo({
        findGroupById: async () => privateGroup,
        removeMember: async () => {
          removed = true;
          return true;
        },
      }),
    );
    await expect(uc.execute('host', 'g-priv', 'host')).rejects.toBeInstanceOf(BadRequestException);
    expect(removed).toBe(false);
  });
});

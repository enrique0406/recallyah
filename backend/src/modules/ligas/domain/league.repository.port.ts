import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueResult,
  LeagueSeasonEntity,
} from './league.entity';

export interface SeasonCloseSnapshot {
  season: LeagueSeasonEntity;
  league: LeagueEntity;
  groups: { group: LeagueGroupEntity; members: LeagueParticipantEntity[] }[];
}

export interface LeagueRepository {
  findGlobalParticipation(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
    season: LeagueSeasonEntity;
    league: LeagueEntity;
  } | null>;

  findPrivateParticipations(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
  }[]>;

  listMembers(groupId: string): Promise<LeagueParticipantEntity[]>;

  findGroupByInviteCode(code: string): Promise<LeagueGroupEntity | null>;

  isMember(groupId: string, userId: string): Promise<boolean>;

  addRecoveredSeconds(participantId: string, secondsDelta: number): Promise<LeagueParticipantEntity>;

  getLifetimeRecoveredSeconds(userId: string): Promise<number>;

  addLifetimeRecoveredSeconds(userId: string, secondsDelta: number): Promise<number>;

  // Crea (si hace falta) Bronce + temporada activa + grupo con cupo, y sienta al usuario.
  ensureBronzeGlobalSeat(userId: string): Promise<LeagueParticipantEntity>;

  createPrivateGroup(userId: string, inviteCode: string, name: string): Promise<LeagueGroupEntity>;

  addMember(groupId: string, userId: string): Promise<LeagueParticipantEntity>;

  findSeasonCloseSnapshot(seasonId: string): Promise<SeasonCloseSnapshot | null>;

  applySeasonClose(input: {
    seasonId: string;
    participantResults: { id: string; result: LeagueResult }[];
    transitions: {
      userId: string;
      leagueSeasonId: string;
      leagueId: string;
      result: LeagueResult;
    }[];
  }): Promise<'closed' | 'already_closed'>;

  listExpiredActiveSeasons(now: Date): Promise<LeagueSeasonEntity[]>;

  listAllLeagues(): Promise<LeagueEntity[]>;

  findActiveSeason(leagueId: string): Promise<LeagueSeasonEntity | null>;

  getLatestClosedSeasonWithMembers(leagueId: string): Promise<{
    season: LeagueSeasonEntity;
    league: LeagueEntity;
    members: LeagueParticipantEntity[];
  } | null>;

  createSeason(leagueId: string, startsAt: Date, endsAt: Date): Promise<LeagueSeasonEntity>;
  ensureAllLeagues(): Promise<void>;
  profilesOf(userIds: string[]): Promise<Map<string, { name: string | null; avatar: string | null }>>;
  listActiveUnseatedUserIds(sinceDay: string): Promise<string[]>;
  /** De `userIds`, los que usaron la app (AppDay) desde `sinceDay` (YYYY-MM-DD). */
  filterActiveUserIds(userIds: string[], sinceDay: string): Promise<string[]>;

  countSeasonParticipants(seasonId: string): Promise<number>;

  createGlobalGroupWithMembers(seasonId: string, userIds: string[]): Promise<void>;

  listShortActiveGlobalGroups(): Promise<{ groupId: string; memberCount: number }[]>;

  addBotsToGroup(groupId: string, count: number): Promise<void>;

  listActiveBotsWithTier(): Promise<{ participantId: string; tier: number }[]>;

  bumpRecoveredSeconds(participantId: string, delta: number): Promise<void>;
  bumpXp(participantId: string, delta: number): Promise<void>;
  setXp(participantId: string, xp: number): Promise<void>;
}

export const LEAGUE_REPOSITORY = Symbol('LEAGUE_REPOSITORY');

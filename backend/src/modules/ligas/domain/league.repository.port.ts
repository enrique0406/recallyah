import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from './league.entity';

export interface LeagueRepository {
  findGlobalParticipation(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
    season: LeagueSeasonEntity;
    league: LeagueEntity;
  } | null>;

  findLatestPrivateParticipation(userId: string): Promise<{
    participant: LeagueParticipantEntity;
    group: LeagueGroupEntity;
  } | null>;

  listMembers(groupId: string): Promise<LeagueParticipantEntity[]>;

  findGroupByInviteCode(code: string): Promise<LeagueGroupEntity | null>;

  isMember(groupId: string, userId: string): Promise<boolean>;

  addRecoveredSeconds(participantId: string, secondsDelta: number): Promise<LeagueParticipantEntity>;

  // Crea (si hace falta) Bronce + temporada activa + grupo con cupo, y sienta al usuario.
  ensureBronzeGlobalSeat(userId: string): Promise<LeagueParticipantEntity>;

  createPrivateGroup(userId: string, inviteCode: string, name: string): Promise<LeagueGroupEntity>;

  addMember(groupId: string, userId: string): Promise<LeagueParticipantEntity>;

  findGroupById(groupId: string): Promise<LeagueGroupEntity | null>;

  /** true si había un asiento de usuario (no bot) y se borró. */
  removeMember(groupId: string, userId: string): Promise<boolean>;
}

export const LEAGUE_REPOSITORY = Symbol('LEAGUE_REPOSITORY');

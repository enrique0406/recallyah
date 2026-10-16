import type {
  League,
  LeagueGroup,
  LeagueParticipant,
  LeagueSeason,
} from '@prisma/client';
import type {
  LeagueEntity,
  LeagueGroupEntity,
  LeagueParticipantEntity,
  LeagueSeasonEntity,
} from '../../domain/league.entity';

export function toLeague(row: League): LeagueEntity {
  return {
    id: row.id,
    name: row.name,
    tier: row.tier,
    allowsPromotion: row.allowsPromotion,
    allowsDemotion: row.allowsDemotion,
  };
}

export function toSeason(row: LeagueSeason): LeagueSeasonEntity {
  return {
    id: row.id,
    leagueId: row.leagueId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: row.status,
  };
}

export function toGroup(row: LeagueGroup): LeagueGroupEntity {
  return {
    id: row.id,
    leagueSeasonId: row.leagueSeasonId,
    type: row.type,
    name: row.name,
    inviteCode: row.inviteCode,
    createdByUserId: row.createdByUserId,
  };
}

export function toParticipant(row: LeagueParticipant): LeagueParticipantEntity {
  return {
    id: row.id,
    leagueGroupId: row.leagueGroupId,
    userId: row.userId,
    isBot: row.isBot,
    botName: row.botName,
    recoveredSeconds: row.recoveredSeconds,
    xp: row.xp,
    lastSyncAt: row.lastSyncAt,
    result: row.result,
  };
}

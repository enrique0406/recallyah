export type LeagueGroupType = 'global' | 'private';
export type LeagueSeasonStatus = 'active' | 'closed';
export type LeagueResult = 'promoted' | 'demoted' | 'stayed';

export interface LeagueEntity {
  id: string;
  name: string;
  tier: number;
  allowsPromotion: boolean;
  allowsDemotion: boolean;
}

export interface LeagueSeasonEntity {
  id: string;
  leagueId: string;
  startsAt: Date;
  endsAt: Date;
  status: LeagueSeasonStatus;
}

export interface LeagueGroupEntity {
  id: string;
  leagueSeasonId: string | null;
  type: LeagueGroupType;
  name: string | null;
  inviteCode: string | null;
  createdByUserId: string | null;
}

export interface LeagueParticipantEntity {
  id: string;
  leagueGroupId: string;
  userId: string | null;
  isBot: boolean;
  recoveredSeconds: number;
  lastSyncAt: Date;
  result: LeagueResult | null;
}

export interface RankedParticipant {
  participantId: string;
  userId: string | null;
  isBot: boolean;
  recoveredSeconds: number;
  rank: number;
}

export interface LeagueBoard {
  group: LeagueGroupEntity;
  league: LeagueEntity | null;
  season: LeagueSeasonEntity | null;
  me: (RankedParticipant & { lastSyncAt: Date; result: LeagueResult | null }) | null;
  nearby: RankedParticipant[];
}

export interface MyLeagueStatus {
  global: LeagueBoard | null;
  privates: LeagueBoard[];
}

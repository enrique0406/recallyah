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
  // Nombre a mostrar del bot. null en participantes reales.
  botName?: string | null;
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
  // Nombre a mostrar (bots). El cliente cae a etiqueta genérica si viene null.
  displayName?: string | null;
}

export interface LeaguePodiumPayout {
  place: 1 | 2 | 3;
  geckcoin: number;
  gcoin: number;
}

export interface LeagueBoard {
  group: LeagueGroupEntity;
  league: LeagueEntity | null;
  season: LeagueSeasonEntity | null;
  me: (RankedParticipant & { lastSyncAt: Date; result: LeagueResult | null }) | null;
  /** Ranking COMPLETO del grupo (1º … último), estilo Duolingo. */
  ranking: RankedParticipant[];
  /** Alias de `ranking` para clientes viejos que leían `nearby`. */
  nearby: RankedParticipant[];
  /**
   * Premios del podio. Solo en ligas GLOBALES; grupos privados van vacíos.
   * El ranking global de la temporada SÍ se reinicia al cerrar la semana.
   * El acumulador de por vida (MyLeagueStatus.lifetimeRecoveredSeconds) no.
   */
  payouts: LeaguePodiumPayout[];
  hoursReset: 'weekly' | 'never';
}

export interface MyLeagueStatus {
  /** Tiempo salvado de redes, para siempre. Misma cifra en Global y Amigos. */
  lifetimeRecoveredSeconds: number;
  global: LeagueBoard | null;
  privates: LeagueBoard[];
}

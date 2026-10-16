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
  /** XP de la semana: con esto se compite (Oscar, 15 oct). */
  xp: number;
  lastSyncAt: Date;
  result: LeagueResult | null;
}

export interface RankedParticipant {
  participantId: string;
  userId: string | null;
  isBot: boolean;
  recoveredSeconds: number;
  xp: number;
  rank: number;
  // Nombre a mostrar: el que eligió la persona (spec 5.1) o el del bot.
  displayName?: string | null;
  /** Foto de perfil (personaje) de la persona; null en bots (el cliente elige uno fijo por nombre). */
  avatar?: string | null;
}

/** Premio del podio en cofres (Oscar: 1º = 2 morados, 2º = 1 morado, 3º = 1 común). */
export interface LeaguePodiumPayout {
  place: 1 | 2 | 3;
  morado: number;
  comun: number;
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
  /**
   * Sin lugar en la liga global (entró a mitad de semana): cuándo empieza la
   * próxima (lunes). La app muestra la cuenta regresiva (spec 5.1).
   */
  proximaLiga: string | null;
}

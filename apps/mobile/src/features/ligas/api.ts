import { api } from "../../lib/api";

export const LIGA_STATUS_KEY = ["ligas", "me"] as const;

// TEMPORAL: todavía no hay Screen Time (iOS) ni UsageStatsManager (Android).
// Hasta esa integración, cada sync manda este delta fijo para ejercitar el
// backend. Reemplazar por el tiempo real recuperado y borrar esta constante.
export const PLACEHOLDER_SECONDS_DELTA = 60;

export type LeagueGroupType = "global" | "private";

export interface LigaGroup {
  id: string;
  leagueSeasonId: string | null;
  type: LeagueGroupType;
  name: string | null;
  inviteCode: string | null;
  createdByUserId: string | null;
}

export interface LigaLeague {
  id: string;
  name: string;
  tier: number;
  allowsPromotion: boolean;
  allowsDemotion: boolean;
}

export interface LigaSeason {
  id: string;
  leagueId: string;
  startsAt: string;
  endsAt: string;
  status: "active" | "closed";
}

export interface LigaRanked {
  participantId: string;
  userId: string | null;
  isBot: boolean;
  recoveredSeconds: number;
  rank: number;
  // Nombre a mostrar (bots y, cuando exista alias público, usuarios reales). El
  // backend lo manda ya moderado; si no viene, la UI cae a una etiqueta genérica.
  displayName?: string | null;
}

export interface LigaMe extends LigaRanked {
  lastSyncAt: string;
  result: "promoted" | "demoted" | "stayed" | null;
}

export interface LigaBoard {
  group: LigaGroup;
  league: LigaLeague | null;
  season: LigaSeason | null;
  me: LigaMe | null;
  nearby: LigaRanked[];
  /** Ranking completo del grupo (1º … último). Si no viene, se arma con nearby. */
  ranking?: LigaRanked[];
  /** Premios del podio. Solo ligas globales; grupos privados llegan []. */
  payouts?: { place: 1 | 2 | 3; geckcoin: number; gcoin: number }[];
  /** weekly = ranking de la temporada. never = ranking del grupo (para siempre). */
  hoursReset?: "weekly" | "never";
}

export interface LigaStatus {
  /** Tiempo salvado de redes, para siempre. Misma cifra en Global y Amigos. */
  lifetimeRecoveredSeconds?: number;
  global: LigaBoard | null;
  privates: LigaBoard[];
}

export function fetchLigaStatus(): Promise<LigaStatus> {
  return api.request<LigaStatus>("/ligas/me");
}

export function syncRecoveredTime(secondsDelta: number): Promise<{
  updated: number;
}> {
  return api.request("/ligas/sync", {
    method: "POST",
    body: { secondsDelta },
  });
}

export function createPrivateLeague(name: string): Promise<{
  group: LigaGroup;
  inviteCode: string | null;
}> {
  return api.request("/ligas/privadas", { method: "POST", body: { name } });
}

export function joinPrivateLeague(inviteCode: string): Promise<{
  group: LigaGroup;
  alreadyMember: boolean;
}> {
  return api.request("/ligas/privadas/unirse", {
    method: "POST",
    body: { inviteCode },
  });
}

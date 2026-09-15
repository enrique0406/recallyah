import type { LigaBoard, LigaRanked, LigaStatus } from "./api";
import { globalPodiumTable } from "./rewards";

// Tablero de muestra para revisar el diseño sin el API. Cuando /ligas/me
// responda de verdad, la pantalla usa esos datos y esto no se ve.

const ME = "preview-me";
const RIVAL_NAMES = [
  "Mateo",
  "Valeria",
  "Lucas",
  "Sofía",
  "Diego",
  "Camila",
  "Andrés",
  "Mariana",
  "Nicolás",
  "Elena",
  "Pablo",
  "Lucía",
  "Tomás",
  "Renata",
  "Iker",
];

function fullRanking(size: number, meRank: number, meSeconds: number): LigaRanked[] {
  return Array.from({ length: size }, (_, i) => {
    const rank = i + 1;
    const isMe = rank === meRank;
    return {
      participantId: isMe ? ME : `p${rank}`,
      userId: isMe ? "preview-user" : `u${rank}`,
      isBot: !isMe,
      recoveredSeconds: isMe ? meSeconds : (size + 1 - rank) * 18000,
      rank,
      displayName: isMe ? null : RIVAL_NAMES[i] ?? `Rival ${rank}`,
    };
  });
}

const GLOBAL_RANKING = fullRanking(15, 15, 6400);
const FRIENDS_RANKING = fullRanking(8, 6, 42000);

export const PREVIEW_LIFETIME_SECONDS = 637730; // 7d 9h 8min 50s

export const PREVIEW_GLOBAL: LigaBoard = {
  group: {
    id: "preview-global",
    leagueSeasonId: "preview-season",
    type: "global",
    name: null,
    inviteCode: null,
    createdByUserId: null,
  },
  league: {
    id: "preview-plata",
    name: "Plata",
    tier: 2,
    allowsPromotion: true,
    allowsDemotion: true,
  },
  season: {
    id: "preview-season",
    leagueId: "preview-plata",
    startsAt: "2026-09-01T00:00:00.000Z",
    endsAt: "2026-09-30T00:00:00.000Z",
    status: "active",
  },
  me: {
    ...(GLOBAL_RANKING.find((r) => r.participantId === ME) as LigaRanked),
    lastSyncAt: "2026-09-11T00:00:00.000Z",
    result: null,
  },
  nearby: GLOBAL_RANKING,
  ranking: GLOBAL_RANKING,
  payouts: globalPodiumTable(2),
  hoursReset: "weekly",
};

export const PREVIEW_FRIENDS: LigaBoard = {
  group: {
    id: "preview-friends",
    leagueSeasonId: null,
    type: "private",
    name: "Los de siempre",
    inviteCode: "RCLYAH",
    createdByUserId: "preview-user",
  },
  league: null,
  season: null,
  me: {
    ...(FRIENDS_RANKING.find((r) => r.participantId === ME) as LigaRanked),
    lastSyncAt: "2026-09-11T00:00:00.000Z",
    result: null,
  },
  nearby: FRIENDS_RANKING,
  ranking: FRIENDS_RANKING,
  payouts: [],
  hoursReset: "never",
};

export const PREVIEW_STATUS: LigaStatus = {
  lifetimeRecoveredSeconds: PREVIEW_LIFETIME_SECONDS,
  global: PREVIEW_GLOBAL,
  privates: [PREVIEW_FRIENDS],
};

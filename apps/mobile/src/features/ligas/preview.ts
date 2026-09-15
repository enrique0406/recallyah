import type { LigaBoard, LigaStatus } from "./api";
import { globalPodiumTable } from "./rewards";

// Tablero de muestra para revisar el diseño sin el API. Cuando /ligas/me
// responda de verdad, la pantalla usa esos datos y esto no se ve.

const ME = "preview-me";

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
    participantId: ME,
    userId: "preview-user",
    isBot: false,
    recoveredSeconds: 191922,
    rank: 3,
    lastSyncAt: "2026-09-11T00:00:00.000Z",
    result: null,
  },
  nearby: [
    { participantId: "p1", userId: "u1", isBot: true, recoveredSeconds: 260000, rank: 1, displayName: "Mateo" },
    { participantId: "p2", userId: "u2", isBot: true, recoveredSeconds: 210000, rank: 2, displayName: "Valeria" },
    { participantId: ME, userId: "preview-user", isBot: false, recoveredSeconds: 191922, rank: 3 },
    { participantId: "p4", userId: "u4", isBot: true, recoveredSeconds: 98000, rank: 4, displayName: "Lucas" },
    { participantId: "p5", userId: "u5", isBot: true, recoveredSeconds: 54000, rank: 5, displayName: "Sofía" },
  ],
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
    participantId: ME,
    userId: "preview-user",
    isBot: false,
    recoveredSeconds: 191922,
    rank: 2,
    lastSyncAt: "2026-09-11T00:00:00.000Z",
    result: null,
  },
  nearby: [
    { participantId: "f1", userId: "u1", isBot: false, recoveredSeconds: 240000, rank: 1 },
    { participantId: ME, userId: "preview-user", isBot: false, recoveredSeconds: 191922, rank: 2 },
    { participantId: "f3", userId: "u3", isBot: false, recoveredSeconds: 88000, rank: 3 },
    { participantId: "f4", userId: "u4", isBot: false, recoveredSeconds: 12000, rank: 4 },
  ],
  payouts: [],
  hoursReset: "never",
};

export const PREVIEW_STATUS: LigaStatus = {
  global: PREVIEW_GLOBAL,
  privates: [PREVIEW_FRIENDS],
};

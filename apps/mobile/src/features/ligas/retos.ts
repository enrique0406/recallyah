import { ApiError } from "@recallyah/api-client";
import { api } from "../../lib/api";
import { intlLocale } from "../../domain/dates";

// Retos entre amigos con apuesta (backend `modules/retos`, spec 5.3).

export type RetoType = "xp" | "completados" | "racha" | "primero";
export const RETO_TYPES: RetoType[] = ["xp", "completados", "racha", "primero"];
export const MIN_BET = { geckcoin: 20, gcoin: 10 } as const;

export interface RetoPlayer {
  userId: string;
  name: string | null;
  avatar: string | null;
  score: number;
  out: boolean;
  left: boolean;
}

export interface Reto {
  id: string;
  name: string;
  type: RetoType;
  meta: number | null;
  currency: "geckcoin" | "gcoin";
  bet: number;
  bote: number;
  maxPlayers: number;
  startsAt: string;
  endsAt: string | null;
  status: "open" | "active" | "finished" | "canceled";
  inviteCode: string;
  soyCreador: boolean;
  winners: string[];
  players: RetoPlayer[];
}

export interface RetoInvitacion {
  id: string;
  reto: { id: string; name: string; type: RetoType; currency: string; bet: number; startsAt: string };
  de: { id: string; name: string | null; avatar: string | null } | null;
}

export const RETOS_KEY = ["retos"] as const;

export const fetchRetos = () => api.request<{ retos: Reto[]; invitaciones: RetoInvitacion[] }>("/retos");
export const createReto = (body: {
  name: string;
  type: RetoType;
  meta?: number;
  currency: "geckcoin" | "gcoin";
  bet: number;
  maxPlayers: number;
  startDay: string;
  durationDays?: number;
}) => api.request<Reto>("/retos", { method: "POST", body });
export const joinReto = (code: string) => api.request<Reto>("/retos/join", { method: "POST", body: { code } });
export const inviteToReto = (id: string, friendId: string) =>
  api.request<{ ok: true }>(`/retos/${id}/invite`, { method: "POST", body: { friendId } });
export const answerInvite = (inviteId: string, accept: boolean) =>
  api.request<unknown>(`/retos/invites/${inviteId}/${accept ? "accept" : "reject"}`, { method: "POST" });
export const deleteReto = (id: string) => api.request<{ ok: true }>(`/retos/${id}`, { method: "DELETE" });
export const leaveReto = (id: string) => api.request<{ ok: true }>(`/retos/${id}/leave`, { method: "POST" });
/** Agregar como amigo a alguien de su liga (como Duolingo). */
export const addLeagueFriend = (userId: string) => api.request<{ ok: true }>(`/friends/${userId}/add`, { method: "POST" });

export function estadoReto(r: Reto, tr: (k: string, o?: Record<string, unknown>) => string): string {
  if (r.status === "open" && Date.parse(r.startsAt) <= Date.now()) return tr("liga.estEsperando");
  if (r.status === "open")
    return tr("liga.estOpen", {
      fecha: new Intl.DateTimeFormat(intlLocale(), { day: "numeric", month: "long" }).format(new Date(r.startsAt)),
    });
  if (r.status === "active") return tr("liga.estActive");
  if (r.status === "canceled") return tr("liga.estCanceled");
  return tr("liga.estFinished");
}

export function retoError(e: unknown, tr: (k: string) => string): string {
  if (e instanceof ApiError) {
    if (e.status === 404) return tr("liga.errCodigo");
    if (e.status === 409) return /monedas|coins/i.test(e.message) ? tr("liga.errSaldo") : /lleno|full/i.test(e.message) ? tr("liga.errLleno") : tr("liga.errEmpezo");
  }
  return tr("common.errorReintentar");
}


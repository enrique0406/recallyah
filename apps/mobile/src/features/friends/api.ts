import { api } from "../../lib/api";

// Amigos por enlace (backend `modules/friends`, spec Parte 6.3).

export const AVATARS = ["memo", "chispa", "coral", "roxi"] as const;
export type Avatar = (typeof AVATARS)[number];

/* eslint-disable @typescript-eslint/no-require-imports */
export const AVATAR_IMG: Record<Avatar, number> = {
  memo: require("../../../assets/avatars/memo.png"),
  chispa: require("../../../assets/avatars/chispa.png"),
  coral: require("../../../assets/avatars/coral.png"),
  roxi: require("../../../assets/avatars/roxi.png"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function avatarImg(a: string | null | undefined): number {
  return AVATAR_IMG[(AVATARS as readonly string[]).includes(a ?? "") ? (a as Avatar) : "memo"];
}

export interface FriendRow {
  id: string;
  name: string | null;
  avatar: string | null;
}

export interface FriendsState {
  code: string;
  avatar: string | null;
  amigos: FriendRow[];
}

export interface Totals {
  habitos: number;
  rutinas: number;
  eventos: number;
  habitosHoy: number;
}

export interface FriendProfile extends FriendRow {
  unido: string;
  racha: number;
  xp: number;
  liga: string | null;
  /** false si solo comparten liga (perfil visto desde Ligas). */
  esAmigo?: boolean;
  geckos: { tipo: string; fase: number }[];
  comparacion: { yo: Totals; el: Totals };
}

export const FRIENDS_KEY = ["friends"] as const;

/** Enlace que se comparte (la web lo abre en la app o manda a descargarla). */
export const friendUrl = (code: string) => `https://recallyah.com/amigo/${code}`;

export const fetchFriends = () => api.request<FriendsState>("/friends");
export const fetchFriend = (id: string) => api.request<FriendProfile>(`/friends/${id}`);
export const acceptFriend = (code: string) =>
  api.request<FriendRow>("/friends/accept", { method: "POST", body: { code } });
export const removeFriend = (id: string) => api.request<void>(`/friends/${id}`, { method: "DELETE" });
export const setAvatar = (avatar: Avatar) =>
  api.request<{ avatar: Avatar }>("/friends/avatar", { method: "PUT", body: { avatar } });

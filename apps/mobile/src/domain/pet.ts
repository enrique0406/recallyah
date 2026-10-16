// Lógica de dominio de la mascota (gecko de racha), portada de
// frontend/src/domain/pet.ts. SOLO lógica (sin sprites/frames): incubación,
// tipo, progresión por fases/puntos y racha de conexión. El backend es la
// fuente de verdad del estado del pet (llega en el snapshot); estos helpers
// derivan lo que la UI del PetZone necesita mostrar.
import type { Completion, GeckoType, Item, Pet } from "@recallyah/schemas";
import { timesPerDayOf } from "./lens";
import { addDays, dayKeyToDate, toDayKey } from "./dates";
import i18n from "../i18n/config";

export type Gender = "f" | "m";

// Días cumplidos para que el huevo eclosione.
export const INCUBATION_DAYS = 3;

// Estado inicial: huevo sin incubar.
export const EMPTY_PET: Pet = {
  eclosionado: false,
  tipo: null,
  fase: 0,
  nacidoEl: null,
  puntos: 0,
};

// Incubación del huevo = cantidad de días distintos en que se abrió la app.
export function incubationDayCount(appDays: string[]): number {
  return appDays.length;
}

// Selección del tipo al nacer, con sesgo por género (espejo del backend, fuente
// de verdad): f → princesa (80%); m → mago/ninja (50/50); sin dato → 1/3 c/u.
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === "f") {
    if (r < 0.8) return "princesa";
    return r < 0.9 ? "mago" : "ninja";
  }
  if (gender === "m") {
    return r < 0.5 ? "mago" : "ninja";
  }
  if (r < 1 / 3) return "princesa";
  return r < 2 / 3 ? "mago" : "ninja";
}

export function geckoName(tipo: GeckoType | null): string {
  return tipo ? i18n.t(`habits.geckoNombres.${tipo}`) : "";
}

// ---------------------------------------------------------------------------
// Colección / progresión: tenés un gecko a la vez; al completarlo (2700 pts) se
// desbloquea el siguiente. El orden arranca con el tipo nacido.
// ---------------------------------------------------------------------------
export const GECKO_SEQUENCE: GeckoType[] = ["princesa", "mago", "ninja"];
export const GECKO_SPAN = 2700; // puntos para completar un gecko

export function geckoOrder(first: GeckoType | null): GeckoType[] {
  if (!first) return [];
  return [first, ...GECKO_SEQUENCE.filter((g) => g !== first)];
}

// Geckos desbloqueados según puntos (1..3).
export function unlockedGeckoCount(points: number): number {
  return Math.min(GECKO_SEQUENCE.length, Math.floor(points / GECKO_SPAN) + 1);
}

// Puntos dentro del gecko actual (0..2700).
export function withinGeckoPoints(points: number): number {
  return points - (unlockedGeckoCount(points) - 1) * GECKO_SPAN;
}

// Racha de conexión: días consecutivos (terminando hoy) con la app abierta. No
// rompe si hoy aún no se registró: arranca desde ayer.
/** Días que cuentan para la racha: los abiertos + los salvados (protector, video o pago). */
export function streakDays(appDays: string[], saves: readonly string[] = []): string[] {
  return saves.length ? [...new Set([...appDays, ...saves])] : appDays;
}

export function connectionStreak(appDays: string[]): number {
  const set = new Set(appDays);
  let cursor = new Date();
  if (!set.has(toDayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    if (!set.has(toDayKey(cursor))) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

// Mejor racha de conexión HISTÓRICA (el run consecutivo más largo de
// appDays), a diferencia de connectionStreak que es la racha ACTUAL (la que
// termina hoy/ayer). Usado por el widget "Racha" 4×2 para mostrar "mejor
// racha: N" junto a la actual.
export function bestConnectionStreak(appDays: string[]): number {
  const sorted = [...new Set(appDays)].sort();
  if (sorted.length === 0) return 0;

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prevMs = dayKeyToDate(sorted[i - 1]).getTime();
    const curMs = dayKeyToDate(sorted[i]).getTime();
    const diffDays = Math.round((curMs - prevMs) / 86_400_000);
    run = diffDays === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

// ---------------------------------------------------------------------------
// PUNTOS. El SERVIDOR es la fuente de verdad (los persiste en pet_states al
// marcar). Acá se recalculan en local igual, y a propósito: el refetch del
// snapshot está debounceado 4s, así que sin esto la barra del gecko no se
// movería hasta 4 segundos después del palomeo. Es una estimación optimista que
// converge con el server porque la fórmula es la misma y determinista.
//
// ⚠️ ARCHIVO GEMELO — la misma fórmula vive en:
//     recallyah/backend/src/core/domain/pet-points.ts   (fuente de verdad)
//     recallyah/frontend/src/domain/pet.ts              (web)
// Si divergen, el usuario ve la barra saltar unos segundos después de marcar.
// La guardia es frontend/src/domain/pet-sync.test.ts.
// ---------------------------------------------------------------------------

// Rendimientos decrecientes POR DÍA: los primeros eventos del día valen mucho,
// los siguientes cada vez menos. El plan gratis topa en 10 items, así que un
// usuario gratis vive entero en el primer tramo; el escalón existe para que un
// Pro con 40 eventos no compre progresión inflando la lista.
export const POINT_TIERS = [
  { hasta: 10, puntos: 10 },
  { hasta: 20, puntos: 5 },
  { hasta: Infinity, puntos: 2 },
] as const;

// Puntos que producen `n` eventos completados en UN día.
export function pointsForDay(n: number): number {
  if (n <= 0) return 0;
  let total = 0;
  let desde = 0;
  for (const tramo of POINT_TIERS) {
    if (n <= desde) break;
    total += (Math.min(n, tramo.hasta) - desde) * tramo.puntos;
    desde = tramo.hasta;
  }
  return total;
}

// Puntos de progreso: se agrupa por día y se aplican los tramos. Se cuenta 1
// evento por FILA, no por `count`: un hábito marcado 5 veces en el día sigue
// siendo un evento (es como funcionaba antes y no cambia).
//
// XP (Oscar, 15 oct 2026; espejo de backend core/domain/pet-points.ts): las XP SON
// los puntos de la barra. Desde XP_START_DAY cada item que queda COMPLETO suma 5
// (hábito) o 10 (rutina); lo anterior conserva los tramos de siempre.
// TODO(Oscar): confirmar si los eventos de fecha fija dan XP (hoy 0).
export const XP_START_DAY = "2026-10-15";
export const XP_BY_KIND = { habit: 5, routine: 10, event: 0 } as const;

export function xpOfItem(item: Pick<Item, "isHabit" | "date">): number {
  return XP_BY_KIND[item.date ? "event" : item.isHabit ? "habit" : "routine"];
}

export function petPoints(completions: Completion[], items: Item[] = []): number {
  const porDia = new Map<string, number>();
  const byId = new Map(items.map((it) => [it.id, it]));
  let xp = 0;
  for (const c of completions) {
    if (c.day < XP_START_DAY) {
      porDia.set(c.day, (porDia.get(c.day) ?? 0) + 1);
      continue;
    }
    const it = byId.get(c.itemId);
    if (it && (c.count ?? 1) >= timesPerDayOf(it)) xp += xpOfItem(it);
  }
  let total = xp;
  for (const n of porDia.values()) total += pointsForDay(n);
  return total;
}

// Umbrales acumulados por fase: F1 0–900 · F2 900–1800 · F3 1800–2700 (tope).
// Los tres tramos miden LO MISMO (900). Antes eran 800/800/1100 y la barra de la
// fase 3 pedía 1100 mientras las otras dos pedían 800 — se leía como un error de
// cuentas. El tope del gecko (2700) no cambió.
//
// ESPEJO de backend/src/core/domain/pet-points.ts y frontend/src/domain/pet.ts:
// hay un test anti-drift (frontend/src/domain/pet-sync.test.ts) que falla si las
// tres copias no declaran lo mismo.
export const PHASE_BOUNDS = [0, 900, 1800, 2700] as const;
export const MAX_POINTS = PHASE_BOUNDS[3]; // 2700

// Fase actual (1, 2 o 3) según puntos acumulados.
export function geckoPhase(points: number): number {
  if (points >= PHASE_BOUNDS[2]) return 3;
  if (points >= PHASE_BOUNDS[1]) return 2;
  return 1;
}

// Puntos en que termina la fase actual (meta de la barra).
export function phaseTarget(points: number): number {
  return PHASE_BOUNDS[geckoPhase(points)];
}

// Progreso 0..1 dentro de la fase actual (para la barra).
export function phaseProgress(points: number): number {
  const phase = geckoPhase(points);
  const start = PHASE_BOUNDS[phase - 1];
  const end = PHASE_BOUNDS[phase];
  const p = Math.min(points, MAX_POINTS);
  return Math.max(0, Math.min(1, (p - start) / (end - start)));
}

import type { DataSnapshot, Item } from "@recallyah/schemas";
import { fetchSnapshot } from "../features/habits/api";
import { todayProgress } from "../domain/metrics";
import { connectionStreak } from "../domain/pet";
import { resolveWidgetTheme, type ResolvedWidget, type WidgetState } from "./resolveWidgetTheme";
import {
  applyNegativeThrottle,
  readNegativeStateCounter,
  writeNegativeStateCounter,
} from "./negativeStateThrottle";
import { FALLBACK_OPEN_APP, HABIT_MAP_EMPTY_LABEL, resolveWidgetLanguage } from "./copy";
import { resolveHabitMapWidget, type ResolvedHabitMapWidget } from "./resolveHabitMapWidget";
import { resolveStreakWidget, type ResolvedStreakWidget } from "./resolveStreakWidget";
import { resolveCalendarWidget, type ResolvedCalendarWidget } from "./resolveCalendarWidget";
import { eventsToday, resolveTodayEventsWidget, type ResolvedTodayEventsWidget } from "./resolveTodayEventsWidget";

function habitsTotalOf(items: Item[]): number {
  return items.filter((it) => it.isHabit && !it.archived).length;
}

function buildState(snapshot: DataSnapshot, now: Date): WidgetState {
  const progress = todayProgress(snapshot.items, snapshot.completions);
  return {
    streak: connectionStreak(snapshot.appDays),
    everUsedApp: snapshot.appDays.length > 0,
    doneToday: progress.done,
    scheduledToday: progress.total,
    habitsTotal: habitsTotalOf(snapshot.items),
    now,
  };
}

/**
 * Resuelve tema + copy para el widget de Android, con el throttle de estados
 * negativos ya aplicado.
 *
 * `snapshot` es OPCIONAL: `WidgetSync.android.tsx` (con la app abierta) ya
 * tiene el snapshot en la cache de react-query y lo pasa directo, para no
 * duplicar el GET /data. El task handler nativo (`androidWidgetTaskHandler.
 * android.tsx`) corre en un proceso HEADLESS sin esa cache — ahí se omite el
 * parámetro y esta función hace su propio fetch.
 *
 * Sin sesión / sin red: fallback neutro invitando a abrir la app, en vez de
 * fallar el render del widget entero (un widget en blanco es peor que uno con
 * un mensaje genérico).
 */
export async function resolveAndroidWidgetContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<ResolvedWidget> {
  const language = await resolveWidgetLanguage();
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchSnapshot();
    } catch {
      return { themeId: "rana_asoma", copy: FALLBACK_OPEN_APP[language] };
    }
  }

  const raw = resolveWidgetTheme(buildState(snap, now), language);
  const counter = await readNegativeStateCounter();
  const throttled = applyNegativeThrottle(raw, counter, now);
  writeNegativeStateCounter(throttled.counter);

  return throttled.resolved;
}

export type AndroidHabitMapContent =
  | { empty: true; emptyLabel: string }
  | (ResolvedHabitMapWidget & { empty: false });

/**
 * Resuelve el contenido del widget "Mapa del hábito" para Android — mismo
 * contrato que `resolveAndroidWidgetContent` (snapshot opcional, fetch propio
 * si falta). Sin sesión/red: mismo mensaje neutro de FALLBACK_OPEN_APP que el
 * resto; con sesión pero sin hábitos: HABIT_MAP_EMPTY_LABEL.
 */
export async function resolveAndroidHabitMapContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<AndroidHabitMapContent> {
  const language = await resolveWidgetLanguage();
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchSnapshot();
    } catch {
      return { empty: true, emptyLabel: FALLBACK_OPEN_APP[language] };
    }
  }
  const resolved = resolveHabitMapWidget(snap.items, snap.completions, snap.tags);
  if (resolved.empty) {
    return { empty: true, emptyLabel: HABIT_MAP_EMPTY_LABEL[language] ?? HABIT_MAP_EMPTY_LABEL.es };
  }
  return resolved;
}

/**
 * Resuelve el contenido del widget "Racha" para Android. Sin sesión/red: cae
 * a `appDays: []` (racha 0, sin throttle — acá no hay estados negativos que
 * limitar, a diferencia del widget de skins).
 */
export async function resolveAndroidStreakContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<ResolvedStreakWidget> {
  const language = await resolveWidgetLanguage();
  const snap = snapshot ?? (await fetchSnapshot().catch(() => undefined));
  return resolveStreakWidget(snap?.appDays ?? [], now, language);
}

/** Resuelve el contenido del widget "Calendario del mes" para Android. */
export async function resolveAndroidCalendarContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<ResolvedCalendarWidget> {
  const language = await resolveWidgetLanguage();
  const snap = snapshot ?? (await fetchSnapshot().catch(() => undefined));
  return resolveCalendarWidget(snap?.items ?? [], now, language);
}

/**
 * Resuelve el contenido del widget "Eventos de hoy" para Android — reemplaza
 * a `resolveAndroidEventsContent` (el widget viejo "próximo evento"). Sin
 * sesión/red: `emptyCopy` cae al mensaje neutro de FALLBACK_OPEN_APP en vez
 * de "Sin eventos hoy" (son dos causas distintas de lista vacía).
 */
export async function resolveAndroidTodayEventsContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<ResolvedTodayEventsWidget> {
  const language = await resolveWidgetLanguage();
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchSnapshot();
    } catch {
      return { dateLabel: "", emptyCopy: FALLBACK_OPEN_APP[language], doneCount: 0, total: 0, rows: [] };
    }
  }
  return resolveTodayEventsWidget(eventsToday(snap.items, now), snap.tags, now, language);
}

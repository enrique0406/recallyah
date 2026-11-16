import type { DataSnapshot, Item } from "@recallyah/schemas";
import { fetchSnapshot } from "../features/habits/api";
import { todayProgress } from "../domain/metrics";
import { connectionStreak, streakDays } from "../domain/pet";
import { resolveWidgetTheme, type ResolvedWidget, type WidgetState } from "./resolveWidgetTheme";
import {
  applyNegativeThrottle,
  readNegativeStateCounter,
  writeNegativeStateCounter,
} from "./negativeStateThrottle";
import { FALLBACK_OPEN_APP, HABIT_MAP_EMPTY_LABEL, resolveWidgetLanguage } from "./copy";
import {
  CALENDAR_WIDGET_DEEP_LINK,
  habitMapDeepLink,
  STREAK_WIDGET_DEEP_LINK,
  TODAY_EVENTS_WIDGET_DEEP_LINK,
} from "./deepLink";
import {
  resolveHabitMapWidget,
  getSelectedHabitMapItemId,
  setSelectedHabitMapItemId,
  type ResolvedHabitMapWidget,
} from "./resolveHabitMapWidget";
import { resolveWidgetPalette, type WidgetPalette } from "./resolveWidgetPalette";
import { resolveStreakWidget, type ResolvedStreakWidget } from "./resolveStreakWidget";
import { resolveCalendarWidget, type ResolvedCalendarWidget } from "./resolveCalendarWidget";
import { eventsToday, resolveTodayEventsWidget, type ResolvedTodayEventsWidget } from "./resolveTodayEventsWidget";
import { fetchOwnSnapshot, withoutGymItems } from "./ownEvents";

function habitsTotalOf(items: Item[]): number {
  return items.filter((it) => it.isHabit && !it.archived).length;
}

function buildState(snapshot: DataSnapshot, now: Date): WidgetState {
  const progress = todayProgress(snapshot.items, snapshot.completions);
  return {
    streak: connectionStreak(streakDays(snapshot.appDays, snapshot.streakSaves)),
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
      snap = await fetchOwnSnapshot();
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

type HabitMapNonEmpty = Extract<ResolvedHabitMapWidget, { empty: false }>;

// Ya trae la paleta real de la app (resolveWidgetPalette) y el deepLink
// mezclados adentro: el consumidor (WidgetSync.android.tsx /
// androidWidgetTaskHandler.android.tsx) solo hace `<RecallyahHabitMapWidget
// {...resolved} width={...} height={...} />`, sin ramificar empty/no-empty a
// mano en cada lugar que lo llama.
export type AndroidHabitMapContent =
  | ({ empty: true; emptyLabel: string; deepLink: string } & WidgetPalette)
  | (HabitMapNonEmpty & { deepLink: string } & WidgetPalette);

/**
 * Resuelve el contenido del widget "Mapa del hábito" para Android — mismo
 * contrato que `resolveAndroidWidgetContent` (snapshot opcional, fetch propio
 * si falta). Sin sesión/red: mismo mensaje neutro de FALLBACK_OPEN_APP que el
 * resto; con sesión pero sin hábitos: HABIT_MAP_EMPTY_LABEL. El hábito
 * elegido a mano en Ajustes (getSelectedHabitMapItemId) y la paleta real de
 * la app se resuelven acá, no en el componente.
 */
export async function resolveAndroidHabitMapContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<AndroidHabitMapContent> {
  const language = await resolveWidgetLanguage();
  const [selectedItemId, palette] = await Promise.all([
    getSelectedHabitMapItemId(),
    resolveWidgetPalette(),
  ]);
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchOwnSnapshot();
    } catch {
      return { empty: true, emptyLabel: FALLBACK_OPEN_APP[language], deepLink: "recallyah:///", ...palette };
    }
  }
  const resolved = resolveHabitMapWidget(snap.items, snap.completions, snap.tags, selectedItemId);
  // El hábito elegido a mano se borró o se archivó desde la última vez: la
  // selección guardada ya no resuelve a ese id (resolveHabitMapWidget cayó al
  // autoelegido) — se limpia sola para volver a "Automático", en vez de
  // quedar apuntando para siempre a un hábito que ya no existe.
  if (selectedItemId && (resolved.empty || resolved.itemId !== selectedItemId)) {
    void setSelectedHabitMapItemId(null);
  }
  if (resolved.empty) {
    return {
      empty: true,
      emptyLabel: HABIT_MAP_EMPTY_LABEL[language] ?? HABIT_MAP_EMPTY_LABEL.es,
      deepLink: "recallyah:///",
      ...palette,
    };
  }
  return { ...resolved, deepLink: habitMapDeepLink(resolved.itemId), ...palette };
}

export type AndroidStreakContent = ResolvedStreakWidget & { deepLink: string } & WidgetPalette;
export type AndroidCalendarContent = ResolvedCalendarWidget & { deepLink: string } & WidgetPalette;
export type AndroidTodayEventsContent = ResolvedTodayEventsWidget & { deepLink: string } & WidgetPalette;

/**
 * Resuelve el contenido del widget "Racha" para Android. Sin sesión/red: cae
 * a `appDays: []` (racha 0, sin throttle — acá no hay estados negativos que
 * limitar, a diferencia del widget de skins).
 */
export async function resolveAndroidStreakContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<AndroidStreakContent> {
  const [language, palette] = await Promise.all([resolveWidgetLanguage(), resolveWidgetPalette()]);
  const snap = snapshot ?? (await fetchOwnSnapshot().catch(() => undefined));
  const resolved = resolveStreakWidget(snap?.appDays ?? [], now, language);
  return { ...resolved, deepLink: STREAK_WIDGET_DEEP_LINK, ...palette };
}

/**
 * Resuelve el contenido del widget "Calendario del mes" para Android. Sin
 * sprite/personaje: el Calendario real de la app no lo tiene (mismo criterio
 * de fidelidad que RecallyahCalendarWidget.tsx).
 */
export async function resolveAndroidCalendarContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<AndroidCalendarContent> {
  const [language, palette] = await Promise.all([resolveWidgetLanguage(), resolveWidgetPalette()]);
  const snap = snapshot ?? (await fetchOwnSnapshot().catch(() => undefined));
  const resolved = resolveCalendarWidget(snap?.items ?? [], now, language);
  return { ...resolved, deepLink: CALENDAR_WIDGET_DEEP_LINK, ...palette };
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
): Promise<AndroidTodayEventsContent> {
  const [language, palette] = await Promise.all([resolveWidgetLanguage(), resolveWidgetPalette()]);
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchOwnSnapshot();
    } catch {
      return {
        dateLabel: "",
        emptyCopy: FALLBACK_OPEN_APP[language],
        doneCount: 0,
        total: 0,
        rows: [],
        deepLink: TODAY_EVENTS_WIDGET_DEEP_LINK,
        ...palette,
      };
    }
  }
  const resolved = resolveTodayEventsWidget(eventsToday(snap.items, now), snap.completions, snap.tags, now, language);
  return { ...resolved, deepLink: TODAY_EVENTS_WIDGET_DEEP_LINK, ...palette };
}

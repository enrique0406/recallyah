import type { DataSnapshot, Item } from "@recallyah/schemas";
import { fetchSnapshot } from "../features/habits/api";
import { todayProgress } from "../domain/metrics";
import { connectionStreak } from "../domain/pet";
import { resolveWidgetTheme, type ResolvedWidget, type WidgetState } from "./resolveWidgetTheme";
import { eventsToday, resolveEventsWidget, type ResolvedEventsWidget } from "./resolveEventsWidget";
import {
  applyNegativeThrottle,
  readNegativeStateCounter,
  writeNegativeStateCounter,
} from "./negativeStateThrottle";
import { FALLBACK_OPEN_APP, resolveWidgetLanguage } from "./copy";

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

/**
 * Resuelve el contenido del widget "próximo evento" para Android — mismo
 * contrato que `resolveAndroidWidgetContent` (snapshot opcional, fetch propio
 * si falta, para el proceso headless del task handler). Sin throttle: a
 * diferencia del widget de racha, acá no hay estados negativos que limitar.
 */
export async function resolveAndroidEventsContent(
  now: Date,
  snapshot?: DataSnapshot,
): Promise<ResolvedEventsWidget> {
  const language = await resolveWidgetLanguage();
  let snap = snapshot;
  if (!snap) {
    try {
      snap = await fetchSnapshot();
    } catch {
      return { copy: FALLBACK_OPEN_APP[language], timeLabel: "", doneCount: 0, total: 0 };
    }
  }

  return resolveEventsWidget({ events: eventsToday(snap.items, now), now }, language);
}

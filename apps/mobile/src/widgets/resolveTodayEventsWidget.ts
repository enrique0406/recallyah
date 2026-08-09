import type { Completion, Item, Tag } from "@recallyah/schemas";
import type { SupportedLanguage } from "../i18n/config";
import { toDayKey, timeRange, weekdayOf } from "../domain/dates";
import { byTime, isScheduledOn, timesPerDayOf } from "../domain/lens";
import { completionCountOf } from "../domain/metrics";
import { hexToRgb } from "../features/habits/tags";
import { tagCardInk } from "../theme/theme";
import { colorOfItem } from "./itemColor";
import { EVENTS_COPY, TODAY_LABEL } from "./copy";

const MAX_ROWS = 3;

// Locale narrow — mismo motivo que resolveCalendarWidget.ts: Intl nativo, sin
// depender de que i18next esté listo en el proceso headless de Android.
const INTL_LOCALE: Record<SupportedLanguage, string> = {
  es: "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
};

// Todo lo de HOY: fecha fija de hoy + rutinas/hábitos recurrentes proyectados
// por día de semana — MISMO criterio que eventsForDate() de app/(tabs)/
// calendario.tsx (la agenda del día seleccionado): `it.date ? it.date ===
// key : isScheduledOn(it, wd)`. Antes este widget solo miraba `item.date`
// (eventos de fecha fija), que deja afuera la mayoría del contenido real de
// "hoy" para la mayoría de usuarios (rutinas y hábitos recurrentes).
export function eventsToday(items: readonly Item[], now: Date): Item[] {
  const wd = weekdayOf(now);
  const key = toDayKey(now);
  return items
    .filter((it) => !it.archived && (it.date ? it.date === key : isScheduledOn(it, wd)))
    .sort(byTime);
}

export type TodayEventRow = {
  id: string;
  name: string;
  /** "" si el item no tiene hora (la mayoría de hábitos/rutinas sueltas). */
  timeLabel: string;
  done: boolean;
  /** Color del tag (hex) — undefined si no tiene, MISMO criterio que ItemCard
   * (`tinted = !!firstHex`): sin tag, la fila no se tiñe. */
  tagColor?: string;
  /** Texto legible sobre `tagColor` — MISMO cálculo que ItemCard
   * (`tagCardInk(hexToRgb(firstHex)).text`, no tagInk). */
  tagInk?: string;
  /** Variante suave de `tagInk` para meta secundaria (hora) — MISMO campo
   * `.soft` de tagCardInk que ItemCard usa para su `inkSoft`. */
  tagInkSoft?: string;
};

export type ResolvedTodayEventsWidget = {
  /** "Hoy · jueves 6" en el idioma del usuario. */
  dateLabel: string;
  /** Copy de estado vacío ("Sin eventos hoy"), solo relevante cuando total === 0. */
  emptyCopy: string;
  doneCount: number;
  total: number;
  /** Hasta MAX_ROWS filas — ver `visibleWindow` para el criterio de selección. */
  rows: readonly TodayEventRow[];
};

function dateLabel(now: Date, language: SupportedLanguage): string {
  const locale = INTL_LOCALE[language] ?? INTL_LOCALE.es;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(now);
  return `${TODAY_LABEL[language] ?? TODAY_LABEL.es} · ${weekday} ${now.getDate()}`;
}

// Ventana de MAX_ROWS filas centrada en "lo que importa ahora": arranca en el
// primer pendiente, salvo que ya esté todo hecho (ahí muestra la cola, los
// últimos hechos) o que falten pocos por delante para llenar la ventana (ahí
// retrocede para no dejar huecos). Con total <= MAX_ROWS esto siempre
// devuelve 0 y se ve la lista completa.
function visibleWindowStart(doneCount: number, total: number): number {
  return Math.max(0, Math.min(doneCount, total - MAX_ROWS));
}

export function resolveTodayEventsWidget(
  events: readonly Item[],
  completions: readonly Completion[],
  tags: readonly Tag[],
  now: Date,
  language: SupportedLanguage,
): ResolvedTodayEventsWidget {
  const total = events.length;
  const todayKey = toDayKey(now);
  // "Hecho" = MISMO criterio que ItemCard/calendario.tsx ("Hoy"): completions
  // de hoy >= veces/día del item, NUNCA si ya pasó su hora — antes este
  // widget marcaba "hecho" solo por reloj (hasPassed), así que un hábito sin
  // marcar aparecía tachado apenas pasaba su hora, y uno marcado temprano
  // seguía "pendiente" hasta que pasara la suya.
  const doneFlags = events.map(
    (e) => completionCountOf(e.id, todayKey, completions as Completion[]) >= timesPerDayOf(e),
  );
  const doneCount = doneFlags.filter(Boolean).length;

  const start = visibleWindowStart(doneCount, total);
  const visible = events.slice(start, start + MAX_ROWS);
  const rows: TodayEventRow[] = visible.map((e, i) => {
    const tagColor = colorOfItem(e, tags);
    const ink = tagColor ? tagCardInk(hexToRgb(tagColor)) : null;
    return {
      id: e.id,
      name: e.text,
      timeLabel: timeRange(e.startTime, e.endTime),
      done: doneFlags[start + i],
      tagColor,
      tagInk: ink?.text,
      tagInkSoft: ink?.soft,
    };
  });

  return {
    dateLabel: dateLabel(now, language),
    emptyCopy: EVENTS_COPY.sinEventos[language] ?? EVENTS_COPY.sinEventos.es,
    doneCount,
    total,
    rows,
  };
}

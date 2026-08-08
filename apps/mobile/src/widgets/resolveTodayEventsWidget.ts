import type { Item, Tag } from "@recallyah/schemas";
import type { SupportedLanguage } from "../i18n/config";
import { toDayKey, timeRange } from "../domain/dates";
import { byTime } from "../domain/lens";
import { colorOfItem, WIDGET_FALLBACK_COLOR } from "./itemColor";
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

// Eventos de HOY: items no archivados con `date` fijo (ver
// packages/schemas/src/data.ts, comentario en itemSchema.date). Portado
// literal de resolveEventsWidget.ts (el widget que este archivo reemplaza).
export function eventsToday(items: readonly Item[], now: Date): Item[] {
  const todayKey = toDayKey(now);
  return items.filter((it) => it.date === todayKey && !it.archived).sort(byTime);
}

function nowTimeKey(now: Date): string {
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

// ¿Ya pasó este evento? Por endTime si existe, si no por startTime. Un evento
// sin ninguna hora nunca se considera "pasado" — mejor mostrarlo de más que
// ocultarlo sin motivo.
export function hasPassed(item: Item, nowKey: string): boolean {
  const boundary = item.endTime ?? item.startTime;
  if (!boundary) return false;
  return boundary < nowKey;
}

export type TodayEventRow = {
  id: string;
  name: string;
  timeLabel: string;
  done: boolean;
  color: string;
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
// primer evento pendiente, salvo que ya esté todo hecho (ahí muestra la cola,
// los últimos hechos) o que falten pocos por delante para llenar la ventana
// (ahí retrocede para no dejar huecos). Con total <= MAX_ROWS esto siempre
// devuelve 0 y se ve la lista completa, como en el mockup (3 eventos, los 3
// visibles).
function visibleWindowStart(doneCount: number, total: number): number {
  return Math.max(0, Math.min(doneCount, total - MAX_ROWS));
}

export function resolveTodayEventsWidget(
  events: readonly Item[],
  tags: readonly Tag[],
  now: Date,
  language: SupportedLanguage,
): ResolvedTodayEventsWidget {
  const total = events.length;
  const nowKey = nowTimeKey(now);
  const doneFlags = events.map((e) => hasPassed(e, nowKey));
  const doneCount = doneFlags.filter(Boolean).length;

  const start = visibleWindowStart(doneCount, total);
  const visible = events.slice(start, start + MAX_ROWS);
  const rows: TodayEventRow[] = visible.map((e, i) => ({
    id: e.id,
    name: e.text,
    timeLabel: timeRange(e.startTime, e.endTime),
    done: doneFlags[start + i],
    color: colorOfItem(e, tags) ?? WIDGET_FALLBACK_COLOR,
  }));

  return {
    dateLabel: dateLabel(now, language),
    emptyCopy: EVENTS_COPY.sinEventos[language] ?? EVENTS_COPY.sinEventos.es,
    doneCount,
    total,
    rows,
  };
}

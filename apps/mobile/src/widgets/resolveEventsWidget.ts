import type { Item } from "@recallyah/schemas";
import type { SupportedLanguage } from "../i18n/config";
import { toDayKey, timeRange } from "../domain/dates";
import { byTime } from "../domain/lens";
import { EVENTS_COPY } from "./copy";

// Eventos de calendario de HOY, ordenados por hora de inicio. Un evento es
// cualquier item no archivado con `date` fijo (ver packages/schemas/src/data.ts,
// comentario en itemSchema.date) — a diferencia de useRoutines.ts, que EXCLUYE
// estos mismos items (`!it.date`) porque esa pantalla es solo hábitos/rutinas.
export function eventsToday(items: readonly Item[], now: Date): Item[] {
  const todayKey = toDayKey(now);
  return items.filter((it) => it.date === todayKey && !it.archived).sort(byTime);
}

export type EventsWidgetState = { events: readonly Item[]; now: Date };

export type ResolvedEventsWidget = {
  /** Nombre del próximo evento, o el copy de estado vacío/completo. */
  copy: string;
  /** timeRange del próximo evento ("6:30–7:30"), o "" si no hay uno. */
  timeLabel: string;
  /** Eventos de hoy cuya hora (fin, o inicio si no tiene fin) ya pasó. */
  doneCount: number;
  /** Eventos de hoy en total. */
  total: number;
};

// Hora actual en el mismo formato "HH:mm" que Item.startTime/endTime, para
// comparar como string igual que hace byTime (lens.ts) — evita reimplementar
// parseo de horas con Date.
function nowTimeKey(now: Date): string {
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

// ¿Ya pasó este evento? Se define por endTime si existe, si no por startTime.
// Un evento sin ninguna hora (raro: solo pasaría con un item mal formado) se
// considera nunca "pasado" — mejor mostrarlo de más que ocultarlo sin motivo.
function hasPassed(item: Item, nowKey: string): boolean {
  const boundary = item.endTime ?? item.startTime;
  if (!boundary) return false;
  return boundary < nowKey;
}

// Análoga a resolveWidgetTheme.ts (misma idea de estado puro, sin I/O). El
// widget es de SOLO LECTURA: a diferencia del "cuadro de hábitos"/"contador
// rápido" de WIDGETS.md §11, acá no hace falta togglear nada, así que no
// necesita App Intents.
//
// `language`: idioma para el copy de estado (vacío/completo) — ver copy.ts.
// `next.text` (el título del evento en sí) NO se traduce: es contenido del
// usuario, no copy de la app, igual que el título de los recordatorios
// locales (ver src/features/reminders/local.ts).
export function resolveEventsWidget(
  state: EventsWidgetState,
  language: SupportedLanguage,
): ResolvedEventsWidget {
  const { events, now } = state;
  const total = events.length;

  if (total === 0) {
    return {
      copy: EVENTS_COPY.sinEventos[language] ?? EVENTS_COPY.sinEventos.es,
      timeLabel: "",
      doneCount: 0,
      total: 0,
    };
  }

  const nowKey = nowTimeKey(now);
  const doneCount = events.filter((e) => hasPassed(e, nowKey)).length;

  if (doneCount === total) {
    return {
      copy: EVENTS_COPY.listoPorHoy[language] ?? EVENTS_COPY.listoPorHoy.es,
      timeLabel: "",
      doneCount,
      total,
    };
  }

  const next = events[doneCount];
  return {
    copy: next.text,
    timeLabel: timeRange(next.startTime, next.endTime),
    doneCount,
    total,
  };
}

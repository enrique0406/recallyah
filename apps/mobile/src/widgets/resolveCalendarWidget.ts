import type { Item } from "@recallyah/schemas";
import type { SupportedLanguage } from "../i18n/config";
import { addDays, toDayKey } from "../domain/dates";
import { EVENTS_TODAY_LABEL } from "./copy";

// Locale BCP-47 por idioma, para `Intl.DateTimeFormat` — deliberadamente
// SEPARADO de `intlLocale()` (domain/dates.ts), que lee `i18n.language` del
// singleton global: ese puede no estar listo en el proceso headless de
// Android (mismo motivo que copy.ts no depende de react-i18next). `Intl.*` es
// una API nativa de JS, no necesita i18next — solo hace falta pasarle el
// locale correcto a mano, con el `language` que ya viaja por todo este
// pipeline (resolveWidgetLanguage/SecureStore).
const INTL_LOCALE: Record<SupportedLanguage, string> = {
  es: "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
};

export type CalendarCell = {
  n: number;
  /** Día de otro mes (relleno de la grilla), se muestra atenuado. */
  out: boolean;
  hasEvent: boolean;
  isToday: boolean;
};

export type ResolvedCalendarWidget = {
  /** "Agosto 2026", ya capitalizado y en el idioma del usuario. */
  monthLabel: string;
  /** Lunes..Domingo, una letra, en el idioma del usuario. */
  weekdayInitials: readonly string[];
  /** Semanas completas (35 o 42 celdas) cubriendo el mes, lunes a domingo. */
  cells: readonly CalendarCell[];
  eventsToday: number;
  eventsTodayLabel: string;
};

function capitalize(s: string): string {
  return s.length === 0 ? s : s[0].toLocaleUpperCase() + s.slice(1);
}

function weekdayInitials(locale: string): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  const monday = new Date(2024, 0, 1); // lunes de referencia conocido
  return Array.from({ length: 7 }, (_, i) => fmt.format(addDays(monday, i)));
}

function monthCells(now: Date, eventDaySet: ReadonlySet<string>): CalendarCell[] {
  const year = now.getFullYear();
  const month = now.getMonth();
  const first = new Date(year, month, 1);
  const startWd = first.getDay(); // 0=domingo..6=sábado
  const mondayOffset = startWd === 0 ? 6 : startWd - 1;
  const gridStart = addDays(first, -mondayOffset);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = mondayOffset + daysInMonth <= 35 ? 35 : 42; // 5 o 6 semanas completas
  const todayKey = toDayKey(now);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = addDays(gridStart, i);
    const key = toDayKey(d);
    cells.push({
      n: d.getDate(),
      out: d.getMonth() !== month,
      hasEvent: eventDaySet.has(key),
      isToday: key === todayKey,
    });
  }
  return cells;
}

// Puntos del calendario = items con FECHA FIJA (`item.date`), igual que
// `eventsToday` de resolveTodayEventsWidget.ts. A propósito NO incluye
// hábitos/rutinas recurrentes proyectadas por día de semana (lo que sí hace
// `eventsForDate` de app/(tabs)/calendario.tsx): esa proyección vive hoy
// adentro de la pantalla de Calendario, no en un módulo compartido, y
// mezclarla acá pintaría un punto en CASI todos los días del mes para
// cualquier usuario con un par de hábitos diarios — menos útil como señal
// de "acá tenés algo con fecha propia".
export function resolveCalendarWidget(
  items: readonly Item[],
  now: Date,
  language: SupportedLanguage,
): ResolvedCalendarWidget {
  const locale = INTL_LOCALE[language] ?? INTL_LOCALE.es;
  const eventDaySet = new Set(
    items.filter((it) => !it.archived && it.date).map((it) => it.date as string),
  );
  const todayKey = toDayKey(now);
  const eventsTodayCount = items.filter((it) => !it.archived && it.date === todayKey).length;

  return {
    monthLabel: capitalize(new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(now)),
    weekdayInitials: weekdayInitials(locale),
    cells: monthCells(now, eventDaySet),
    eventsToday: eventsTodayCount,
    eventsTodayLabel: EVENTS_TODAY_LABEL[language] ?? EVENTS_TODAY_LABEL.es,
  };
}

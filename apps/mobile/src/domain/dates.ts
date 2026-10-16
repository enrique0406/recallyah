import type { Weekday } from "@recallyah/schemas";
import i18n from "../i18n/config";

// Locale BCP-47 para Intl/toLocaleDateString por idioma soportado (ver
// src/i18n/config.ts). No es el mismo string que la clave de i18next: acá
// hace falta la región para que mes/día de semana salgan bien.
const INTL_LOCALE: Record<string, string> = {
  es: "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
};
export function intlLocale(): string {
  return INTL_LOCALE[i18n.language] ?? "es-419";
}

// Utilidades de fecha en hora LOCAL. DayKey = "YYYY-MM-DD". Portadas de
// frontend/src/domain/dates.ts (+ dateFormatters.ts). Mismos resultados que el
// web y el backend.

export function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return toDayKey(new Date());
}

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

// Medianoche del día SIGUIENTE a `d` — punto de corte para que un widget
// programado (updateTimeline de iOS) sepa cuándo "hoy" pasa a ser otro día sin
// que la app esté abierta. `setHours(24, ...)` normaliza solo al día
// siguiente 00:00, no hace falta sumar un día antes.
export function nextMidnight(d: Date): Date {
  const r = new Date(d);
  r.setHours(24, 0, 0, 0);
  return r;
}

export function weekdayOf(d: Date): Weekday {
  return d.getDay() as Weekday;
}

// Lunes como inicio de semana.
export function startOfWeek(d: Date): Date {
  const r = new Date(d);
  const wd = r.getDay();
  const diff = wd === 0 ? -6 : 1 - wd;
  r.setDate(r.getDate() + diff);
  r.setHours(0, 0, 0, 0);
  return r;
}

// "06:30" -> "6:30" (quita el cero inicial de la hora).
export function fmtTime(t: string): string {
  return t.replace(/^0(\d)/, "$1");
}

// Rango horario: "6:30–7:30", "6:30" si no hay fin, o "".
export function timeRange(start?: string, end?: string): string {
  if (!start) return "";
  return end ? `${fmtTime(start)}–${fmtTime(end)}` : fmtTime(start);
}

// Orden de la UI: L M M J V S D.
export const WEEKDAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

// Etiqueta corta de un día de semana (una letra), en el idioma activo.
export function weekdayShort(d: Weekday): string {
  return i18n.t(`tabs.calendario.diasCorto.${d}`);
}

// Etiqueta larga de un día de semana ("Lunes"…), en el idioma activo.
export function weekdayLong(d: Weekday): string {
  return i18n.t(`tabs.calendario.diasLargo.${d}`);
}

// Fecha de hoy en largo: "viernes, 6 de junio".
export function formatToday(date: Date = new Date()): string {
  return date.toLocaleDateString(intlLocale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// Fecha de la línea de Rutinas: "miércoles 7 de octubre" (sin la coma de
// formatToday). Día de la semana + día y mes, cada uno con Intl para que el orden
// y las mayúsculas sean los del idioma (en inglés: "Wednesday October 7").
export function formatDayLine(date: Date = new Date()): string {
  const loc = intlLocale();
  const weekday = date.toLocaleDateString(loc, { weekday: "long" });
  const dayMonth = date.toLocaleDateString(loc, { day: "numeric", month: "long" });
  return `${weekday} ${dayMonth}`;
}

// Días de recurrencia legibles: [1,3] -> "lun y mié".
export function recurrenceLabel(days: Weekday[]): string {
  const short = WEEKDAY_ORDER.filter((d) => days.includes(d)).map((d) =>
    weekdayLong(d).slice(0, 3).toLowerCase(),
  );
  if (short.length <= 1) return short.join("");
  return i18n.t("tabs.calendario.recurrenciaY", {
    lista: short.slice(0, -1).join(", "),
    ultimo: short[short.length - 1],
  });
}

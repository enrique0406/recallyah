import type { SupportedLanguage } from "../i18n/config";
import { addDays, startOfWeek, toDayKey } from "../domain/dates";
import { bestConnectionStreak, connectionStreak } from "../domain/pet";
import { DAYS_UNIT_LABEL, STREAK_RECORD_LABEL, streakRemainingCopy } from "./copy";

// Locale narrow — mismo motivo que resolveCalendarWidget.ts (Intl nativo, sin
// depender de que i18next esté listo en el proceso headless de Android).
const INTL_LOCALE: Record<SupportedLanguage, string> = {
  es: "es-419",
  en: "en-US",
  "pt-BR": "pt-BR",
  fr: "fr-FR",
  de: "de-DE",
};

export type ResolvedStreakWidget = {
  current: number;
  daysUnit: string; // "días"/"days"/...
  /** "¡Nuevo récord!" o "Mejor racha: N · te faltan M", ya resuelto en el idioma del usuario. */
  statusLabel: string;
  /** Lunes..Domingo de la semana de `now`. Días futuros quedan en false (no se puede "usar la app" todavía). */
  weekDots: readonly boolean[];
  /** Iniciales del primer y último día de semana (L / D en es, M / S en en, …). */
  weekStartLabel: string;
  weekEndLabel: string;
};

export function resolveStreakWidget(
  appDays: readonly string[],
  now: Date,
  language: SupportedLanguage,
): ResolvedStreakWidget {
  const list = appDays as string[];
  const current = connectionStreak(list);
  const best = bestConnectionStreak(list);
  const isRecord = best > 0 && current >= best;
  const set = new Set(list);
  const todayKey = toDayKey(now);
  const weekStart = startOfWeek(now);

  const weekDots: boolean[] = [];
  for (let i = 0; i < 7; i++) {
    const key = toDayKey(addDays(weekStart, i));
    weekDots.push(key <= todayKey && set.has(key));
  }

  const locale = INTL_LOCALE[language] ?? INTL_LOCALE.es;
  const narrow = new Intl.DateTimeFormat(locale, { weekday: "narrow" });

  return {
    current,
    daysUnit: DAYS_UNIT_LABEL[language] ?? DAYS_UNIT_LABEL.es,
    statusLabel: isRecord
      ? STREAK_RECORD_LABEL[language] ?? STREAK_RECORD_LABEL.es
      : streakRemainingCopy(best, Math.max(0, best - current), language),
    weekDots,
    weekStartLabel: narrow.format(weekStart),
    weekEndLabel: narrow.format(addDays(weekStart, 6)),
  };
}

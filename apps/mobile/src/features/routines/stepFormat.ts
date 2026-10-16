import type { RoutineStep } from "@recallyah/schemas";
import i18n from "../../i18n/config";
import { intlLocale } from "../../domain/dates";

// Igual que frontend/src/features/routines/stepFormat.ts.
/** 30 → "30 s" · 60 → "1 min" · 90 → "1 min 30 s". */
export function fmtSeconds(sec: number): string {
  if (sec < 60) return i18n.t("rutina.resumen.segundos", { count: sec });
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? i18n.t("rutina.resumen.minutosSegundos", { m, s }) : i18n.t("rutina.resumen.minutos", { count: m });
}

/** "3 × 12 · 20 kg · descanso 60 s", "3 × 30 s", "3 series" o "" (check simple). */
export function stepSummary(s: RoutineStep): string {
  const parts: string[] = [];
  if (s.reps) parts.push(`${s.sets} × ${s.reps}`);
  else if (s.durationSec) parts.push(`${s.sets} × ${fmtSeconds(s.durationSec)}`);
  else if (s.sets > 1) parts.push(i18n.t("rutina.resumen.series", { count: s.sets }));
  if (s.weightKg) parts.push(`${s.weightKg.toLocaleString(intlLocale())} kg`);
  if (s.restSec) parts.push(i18n.t("rutina.resumen.descanso", { tiempo: fmtSeconds(s.restSec) }));
  return parts.join(" · ");
}

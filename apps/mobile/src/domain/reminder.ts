// Lógica del recordatorio, portada de frontend/src/domain/reminder.ts. En el
// item se guarda SIEMPRE una hora absoluta (`reminderTime`, "HH:mm"); la UI lo
// expresa como "X min antes" de la hora de inicio o como hora exacta.

export type ReminderMode = "none" | "5" | "15" | "30" | "60" | "exact";

// `label` es una CLAVE de traducción (routines.recordatorio.*), resuelta por
// quien la consume (ver CreateSheet.tsx) — no texto literal.
export const REMINDER_OFFSETS: { key: ReminderMode; label: string }[] = [
  { key: "5", label: "routines.recordatorio.min5" },
  { key: "15", label: "routines.recordatorio.min15" },
  { key: "30", label: "routines.recordatorio.min30" },
  { key: "60", label: "routines.recordatorio.h1" },
];

const pad = (n: number) => n.toString().padStart(2, "0");

function hmToMin(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

function minToHm(total: number): string {
  const t = Math.max(0, total); // no cruzamos a la noche anterior: tope en 00:00
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

// (mode, exact, startTime) -> hora absoluta a guardar (o undefined si "none" o
// si se pidió un offset sin hora de inicio).
export function resolveReminderTime(
  mode: ReminderMode,
  exact: string,
  startTime?: string,
): string | undefined {
  if (mode === "none") return undefined;
  if (mode === "exact") return exact || undefined;
  if (!startTime) return undefined; // "X antes" necesita hora de inicio
  return minToHm(hmToMin(startTime) - Number(mode));
}

// hora absoluta guardada -> (mode, exact) para reconstruir la UI.
export function deriveReminderMode(
  reminderTime: string | undefined,
  startTime?: string,
): { mode: ReminderMode; exact: string } {
  if (!reminderTime) return { mode: "none", exact: startTime ?? "07:00" };
  if (startTime) {
    for (const { key } of REMINDER_OFFSETS) {
      if (resolveReminderTime(key, "", startTime) === reminderTime) {
        return { mode: key, exact: reminderTime };
      }
    }
  }
  return { mode: "exact", exact: reminderTime };
}

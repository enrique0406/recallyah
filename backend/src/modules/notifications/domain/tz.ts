// Hora local del usuario a partir de su timezone IANA, usando Intl (sin libs).
// Los slots (mañana/tarde/semanal) y el cap diario se evalúan en hora local.

export interface LocalNow {
  day: string; // "YYYY-MM-DD" local
  hour: number; // 0..23 local
  weekday: number; // 0=domingo .. 6=sábado local
}

export function localNow(timezone: string, at: Date = new Date()): LocalNow {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(at);
  } catch {
    // timezone inválida → cae a UTC.
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(at);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const year = get('year');
  const month = get('month');
  const dayNum = get('day');
  let hour = parseInt(get('hour'), 10);
  if (hour === 24) hour = 0; // algunos entornos devuelven '24' a medianoche
  const wdMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    day: `${year}-${month}-${dayNum}`,
    hour,
    weekday: wdMap[get('weekday')] ?? 0,
  };
}

// Horas de silencio: 22:00–08:00 local (regla global del brief).
export function isQuietHour(hour: number): boolean {
  return hour >= 22 || hour < 8;
}

export type Slot = 'morning' | 'evening' | 'weekly';

// Qué slot corresponde a la hora local (o null si ninguno).
//   - weekly: domingo 18:00
//   - evening: 19:00–21:00
//   - morning: 08:00–11:00 (ventana por defecto; la hora exacta es "aprendida"
//     por usuario en una iteración futura)
export function slotForHour(now: { hour: number; weekday: number }): Slot | null {
  if (now.weekday === 0 && now.hour === 18) return 'weekly';
  if (now.hour >= 19 && now.hour <= 21) return 'evening';
  if (now.hour >= 8 && now.hour <= 11) return 'morning';
  return null;
}

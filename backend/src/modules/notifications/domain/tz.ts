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

// Rango UTC de un día LOCAL ("YYYY-MM-DD" en `timezone`) → [start, end).
//
// Por qué existe: el feed guardaba los eventos con `sentAt` en UTC y filtraba con
// `new Date(`${day}T00:00:00.000Z`)`, o sea tratando la clave del día LOCAL como
// si fuera medianoche UTC, y sin tope superior. En Costa Rica (UTC-6) eso corría
// la ventana 6 horas y no la cerraba nunca: TODA notificación enviada después de
// las 18:00 local (≥ 00:00 UTC del día siguiente) entraba en la ventana de DOS
// días locales seguidos, y el usuario la veía repetida al día siguiente. Como los
// avisos de la tarde salen 19:00–21:00, les pasaba a todos.
export function localDayRange(day: string, timezone: string): { start: Date; end: Date } {
  return { start: zonedMidnight(day, timezone), end: zonedMidnight(nextDay(day), timezone) };
}

// Medianoche local de `day` en `timezone`, como instante UTC.
function zonedMidnight(day: string, timezone: string): Date {
  const naive = Date.parse(`${day}T00:00:00.000Z`);
  // Primer tanteo con el offset de ese instante y una corrección: el offset puede
  // cambiar entre medio (DST). Costa Rica no cambia de hora, pero el motor ya
  // acepta cualquier timezone IANA y esto no puede depender de eso.
  let ts = naive - tzOffsetMs(new Date(naive), timezone);
  ts = naive - tzOffsetMs(new Date(ts), timezone);
  return new Date(ts);
}

function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Offset de la timezone en ese instante (ms). Positivo al este de Greenwich.
function tzOffsetMs(at: Date, timezone: string): number {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(at);
  } catch {
    return 0; // timezone inválida → UTC, igual que localNow()
  }
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '0', 10);
  let hour = get('hour');
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'));
  return asUtc - at.getTime();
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

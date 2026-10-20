// Textos de fecha/hora de una clase, siempre en la zona horaria del gimnasio.

export function classWhen(startsAt: Date, timezone: string) {
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es', { timeZone: timezone, ...o }).format(startsAt);
  const time = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
  const date = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
  return {
    time,
    date,
    /** "el sábado 17 de octubre a las 18:00" */
    full: `${date} a las ${time}`,
    /** "en 1 hora" / "en 30 min" */
    relativeTime(now: Date): string {
      const min = Math.max(0, Math.round((startsAt.getTime() - now.getTime()) / 60000));
      if (min >= 120) return `en ${Math.round(min / 60)} horas`;
      if (min >= 60) return 'en 1 hora';
      return `en ${min} min`;
    },
  };
}

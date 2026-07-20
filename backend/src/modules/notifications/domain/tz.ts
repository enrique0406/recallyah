// Reglas de HORARIO propias de las notificaciones (silencio y slots).
//
// Los helpers genéricos de zona horaria (`localNow`, `localDayRange`) se mudaron a
// `core/domain/tz.ts`: dejaron de ser solo de notificaciones cuando el sistema de
// monedas necesitó resolver el día local del usuario, y notifications no puede ser
// una dependencia de core. Se re-exportan desde acá para que los imports de este
// módulo sigan funcionando sin cambios.
export { localNow, localDayRange, type LocalNow } from '../../../core/domain/tz';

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

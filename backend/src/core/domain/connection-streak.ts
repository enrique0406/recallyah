// Racha de CONEXIÓN — ARCHIVO GEMELO, calcado (misma fórmula) de:
//     recallyah/frontend/src/domain/pet.ts        (web, connectionStreak)
//     recallyah-mono/apps/mobile/src/domain/pet.ts (móvil)
//
// Ahí se calcula en el cliente para mover la mascota al instante. Acá no existía
// ningún lado que la calculara — el backend solo guardaba los `app_days` crudos
// (ver AppDayRepository) y dejaba que cada cliente sacara la cuenta. La necesita
// el backoffice admin para mostrar el perfil de un usuario sin reinventar qué
// cuenta como "racha".
//
// Días consecutivos (terminando HOY) en que se abrió la app. No rompe si hoy
// todavía no se registró: arranca desde ayer.
import { addDays, toDayKey } from './dates';

export function connectionStreak(appDays: string[]): number {
  const set = new Set(appDays);
  let cursor = new Date();
  if (!set.has(toDayKey(cursor))) cursor = addDays(cursor, -1);
  let streak = 0;
  for (let i = 0; i < 3650; i++) {
    if (!set.has(toDayKey(cursor))) break;
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

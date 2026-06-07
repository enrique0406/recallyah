// Lógica de dominio de la mascota (gecko de racha) — versión SIMPLE.
// Copy en español; identificadores en inglés (igual que el resto del dominio).
import type { Completion, DayKey, Gender, GeckoType, Item, PetState } from './types';
import { addDays, toDayKey } from './dates';

// Días cumplidos necesarios para que el huevo eclosione.
export const INCUBATION_DAYS = 3;

// Estado inicial: huevo sin incubar.
export const EMPTY_PET: PetState = {
  eclosionado: false,
  tipo: null,
  fase: 0,
  nacidoEl: null,
  puntos: 0,
};

// ---------------------------------------------------------------------------
// Días cumplidos ACUMULADOS = cantidad de días distintos con al menos un
// hábito completado. Es el contador de incubación Y, tras nacer, la racha de
// la mascota. Es a prueba de fallos: contar días DISTINTOS implica que un día
// fallado simplemente no suma (no reinicia). Cumplir día 1, fallar día 2 →
// queda en 1 y vuelve a subir el próximo día cumplido. Nunca baja.
// ---------------------------------------------------------------------------
export function fulfilledDayCount(items: Item[], completions: Completion[]): number {
  // Solo cuentan los hábitos (isHabit). Incluimos archivados: un día cumplido
  // en el pasado sigue contando aunque luego pauses/archives el hábito.
  const habitIds = new Set(items.filter((it) => it.isHabit).map((it) => it.id));
  const days = new Set<string>();
  for (const c of completions) {
    if (habitIds.has(c.itemId)) days.add(c.day);
  }
  return days.size;
}

// ---------------------------------------------------------------------------
// Selección del tipo al nacer, con SESGO por género del perfil:
//   - femenino → ~60% princesa, 40% repartido (20/20) entre mago y ninja.
//   - masculino o SIN dato → reparto parejo 1/3 entre los tres.
// Ajustá los umbrales acá si cambia el balance deseado.
// ---------------------------------------------------------------------------
export function pickGeckoType(gender?: Gender): GeckoType {
  const r = Math.random();
  if (gender === 'f') {
    if (r < 0.6) return 'princesa';
    return r < 0.8 ? 'mago' : 'ninja';
  }
  // Parejo: tres tercios.
  if (r < 1 / 3) return 'princesa';
  return r < 2 / 3 ? 'mago' : 'ninja';
}

// Nombre visible del gecko (en PR es el tipo capitalizado).
const GECKO_NAMES: Record<GeckoType, string> = {
  princesa: 'Princesa',
  mago: 'Mago',
  ninja: 'Ninja',
};
export function geckoName(tipo: GeckoType | null): string {
  return tipo ? GECKO_NAMES[tipo] : '';
}

// ---------------------------------------------------------------------------
// Racha de CONEXIÓN: días consecutivos (terminando hoy) en que se abrió la app.
// No rompe si hoy aún no se registró: arranca desde ayer.
// ---------------------------------------------------------------------------
export function connectionStreak(appDays: DayKey[]): number {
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

// ---------------------------------------------------------------------------
// Puntos de progreso del gecko (PLACEHOLDER capa 1): 1 punto por cada hábito
// completado. La capa 2 redefinirá la fórmula y los umbrales reales de fase.
// ---------------------------------------------------------------------------
export const POINTS_PER_LEVEL = 10;
export function petPoints(items: Item[], completions: Completion[]): number {
  const habitIds = new Set(items.filter((it) => it.isHabit).map((it) => it.id));
  let n = 0;
  for (const c of completions) if (habitIds.has(c.itemId)) n++;
  return n;
}

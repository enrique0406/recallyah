// Límites del PLAN GRATIS. Viven acá, sueltos de cualquier módulo, porque los
// necesitan tanto items (para no dejar crear de más) como billing (para congelar
// el exceso al bajar de Pro). Tenerlos en items creaba un ciclo de imports:
// item.use-cases → PlanService → item.use-cases, y con eso Nest no podía resolver
// las dependencias (la clase llegaba `undefined` en tiempo de arranque).
//
// Cupo POR TIPO (decisión de Oscar, 7 oct 2026; reemplaza el cupo único de 10):
//   2 rutinas · 5 hábitos · 3 eventos, y 3 mini hábitos por rutina.
// Los tres tipos son la misma tabla `items`; el tipo sale de los datos:
//   evento = tiene `date` (fecha fija) · hábito = `isHabit` · rutina = el resto.
// A quien ya tenga más NO se le quita nada: conserva lo que tiene y simplemente
// no puede crear otro de ese tipo hasta bajar del tope. El congelamiento
// (frozenAt) es otra cosa y solo aplica al downgrade de Pro → Free.

export type ItemKind = 'routine' | 'habit' | 'event';

export const FREE_LIMITS: Readonly<Record<ItemKind, number>> = {
  routine: 2,
  habit: 5,
  event: 3,
};

/** Mini hábitos por rutina en el plan gratis. Pro: sin tope. */
export const FREE_STEPS_PER_ROUTINE = 3;

/** Total de elementos activos en el plan gratis (suma de los tres tipos). */
export const FREE_ITEM_LIMIT = FREE_LIMITS.routine + FREE_LIMITS.habit + FREE_LIMITS.event;

export const ITEM_KIND_LABEL: Readonly<Record<ItemKind, string>> = {
  routine: 'rutinas activas',
  habit: 'hábitos activos',
  event: 'eventos activos',
};

export function itemKind(it: { date?: string | null; isHabit?: boolean | null }): ItemKind {
  if (it.date) return 'event';
  return it.isHabit ? 'habit' : 'routine';
}

/** Filtro de Prisma equivalente a `itemKind(...) === kind`. */
export function kindWhere(kind: ItemKind): { date: null | { not: null }; isHabit?: boolean } {
  if (kind === 'event') return { date: { not: null } };
  return { date: null, isHabit: kind === 'habit' };
}

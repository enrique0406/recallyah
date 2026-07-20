// ¿Qué tenía programado el usuario para un día, y cuánto de eso cumplió?
//
// Existía enterrado como funciones privadas de `context-builder.service.ts`
// (isDueOn, targetOf, isDoneFully), donde solo servía para decidir si mandar un push.
// Ahora también decide cuánta MONEDA cobra el usuario, así que se extrae acá y se
// corrigen dos cosas que en un push no molestaban y pagando sí:
//
//   1. Cuenta rutinas y eventos de calendario, no solo hábitos. El cupo del plan
//      gratis (FREE_ITEM_LIMIT) ya trata a los tres como una bolsa única, y el
//      usuario entiende "mi día" como todo lo que tenía programado. Con el filtro
//      viejo (`it.isHabit`), quien organiza su día con rutinas y eventos no cobraba
//      nada nunca.
//
//   2. Arregla `days_per_week`. `isDueOn` lo cuenta como vencido los 7 días, así que
//      un hábito de "3 veces por semana" pedía 7 de 7 y ese usuario JAMÁS llegaba al
//      100%. Acá vence solo mientras no haya cumplido su cuota semanal: hechas las 3,
//      sale del denominador del día.
//
// `context-builder.service.ts` NO se toca: sus reglas siguen siendo las correctas
// para notificaciones. La divergencia es deliberada.
import type { ItemEntity } from '../../modules/items/domain/item.entity';
import type { Weekday } from './types';

// Lo mínimo que necesitamos de una completion. Compatible con CompletionEntity.
export interface CompletionLike {
  itemId: string;
  day: string; // "YYYY-MM-DD"
  count?: number;
}

export interface DaySchedule {
  programados: number;
  cumplidos: number;
}

// Weekday de una clave "YYYY-MM-DD". Se ancla a MEDIODÍA UTC a propósito: a las
// 00:00 un corrimiento de zona horaria puede caer en el día anterior.
export function weekdayOfDayKey(day: string): Weekday {
  return new Date(`${day}T12:00:00Z`).getUTCDay() as Weekday;
}

// Día anterior a una clave "YYYY-MM-DD". Ancla a mediodía UTC por la misma razón
// que `weekdayOfDayKey`: a las 00:00 un corrimiento de zona horaria cae en otro día.
export function prevDayKey(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// Lunes de la semana que contiene `day`, como clave "YYYY-MM-DD".
// Lunes y no domingo: es el criterio que ya usa `startOfWeek` en dates.ts.
export function weekStartOf(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const wd = d.getUTCDay(); // 0=domingo
  const diff = wd === 0 ? 6 : wd - 1; // días desde el lunes
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

// Veces que hay que hacer el item ese día. Solo el target `daily` puede pedir más
// de una marca; cualquier otro tipo es 1. (Espejo de `timesPerDayOf` del cliente.)
export function timesPerDayOf(item: ItemEntity): number {
  const t = item.target;
  if (t?.type === 'daily' && t.count && t.count > 1) return t.count;
  return 1;
}

// ¿El item está programado para ese día?
//
// Sigue la MISMA proyección que usan Rutinas y Calendario en el cliente
// (`isScheduledOn` en frontend/src/domain/lens.ts), para que el servidor no cuente
// un día distinto del que el usuario está viendo en pantalla:
//   - evento de fecha fija (`date`): solo ese día, no se proyecta por weekday
//   - con `days`: los weekdays de la lista
//   - sin `days`: todos los días
//
// Encima de eso, el caso especial de `days_per_week` (ver cabecera del archivo).
export function isScheduledOn(
  item: ItemEntity,
  day: string,
  completions: CompletionLike[],
): boolean {
  if (item.archived || item.frozen) return false;

  // Evento de fecha fija: aparece SOLO en su día.
  if (item.date) return item.date === day;

  const wd = weekdayOfDayKey(day);

  // "N veces por semana": no tiene día asignado. Vence mientras falte cuota en la
  // semana; una vez cumplida, deja de contar hasta el lunes siguiente. Sin esto, el
  // denominador del día lo incluye siempre y el usuario nunca cierra el día al 100%.
  if (item.target?.type === 'days_per_week') {
    const meta = Math.max(1, item.target.count ?? 1);
    const lunes = weekStartOf(day);
    // Cuenta lo hecho ANTES de `day`, sin incluirlo. Si se incluyera, el día en que
    // el usuario cierra la cuota el hábito saldría del denominador por haberla
    // cerrado — o sea que cumplir lo haría desaparecer y perdería el crédito justo
    // ese día. Con el corte en `< day`: con meta 3 y 2 hechas, el tercer día todavía
    // vence (y cuenta como cumplido); el cuarto ya no.
    const hechasAntes = completions.filter(
      (c) => c.itemId === item.id && c.day >= lunes && c.day < day,
    ).length;
    return hechasAntes < meta;
  }

  // `specific_days` vive en el target; las rutinas usan `days`. Se respetan los dos.
  if (item.target?.type === 'specific_days') {
    return (item.target.days ?? []).includes(wd);
  }
  if (item.days && item.days.length > 0) return item.days.includes(wd);
  return true;
}

// ¿Se cumplió del todo ese día? Un hábito con contador (ej. tomar agua 9 veces) NO
// está hecho con una sola marca: está hecho cuando llega a su meta.
export function isDoneOn(
  item: ItemEntity,
  day: string,
  completions: CompletionLike[],
): boolean {
  const fila = completions.find((c) => c.itemId === item.id && c.day === day);
  if (!fila) return false;
  const meta = timesPerDayOf(item);
  // `count` puede venir undefined en filas viejas; con meta 1 basta que exista.
  return meta === 1 ? true : (fila.count ?? 1) >= meta;
}

// Resumen del día: cuántos items estaban programados y cuántos se cumplieron.
// Es el numerador y el denominador con los que se calcula la moneda del día.
export function scheduleFor(
  items: ItemEntity[],
  day: string,
  completions: CompletionLike[],
): DaySchedule {
  const programados = items.filter((it) => isScheduledOn(it, day, completions));
  return {
    programados: programados.length,
    cumplidos: programados.filter((it) => isDoneOn(it, day, completions)).length,
  };
}

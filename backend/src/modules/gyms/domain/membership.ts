// Reglas de la mensualidad del socio. Todo trabaja con días "YYYY-MM-DD" en la
// zona horaria del GYM (ver localNow en core/domain/tz.ts): "hoy" para un gym de
// Costa Rica no es el "hoy" del servidor.
//
// Convención: `dueDate` es el ÚLTIMO día pagado. El socio está vencido recién
// cuando hoy > dueDate.

export type DayKey = string;

export type PaymentStatus = 'ok' | 'soon' | 'overdue';

/** "Por vencer" = vence dentro de los próximos 7 días (hoy incluido). */
export const SOON_DAYS = 7;

/** Ventana para deshacer "Marcar como pagado". */
export const PAYMENT_UNDO_WINDOW_MS = 60_000;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDayKey(s: string): boolean {
  if (!DAY_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parse(day: DayKey): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fmt(d: Date): DayKey {
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: DayKey, to: DayKey): number {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
}

/**
 * Suma meses de calendario. Si el día no existe en el mes destino se ajusta al
 * último día (31-ene + 1 mes = 28/29-feb), para que nadie "pierda" ni "gane" días
 * por cómo cae el calendario.
 */
export function addMonths(day: DayKey, n: number): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return fmt(target);
}

export function endOfMonth(day: DayKey): DayKey {
  const [y, m] = day.split('-').map(Number);
  return fmt(new Date(Date.UTC(y, m, 0)));
}

export function paymentStatus(dueDate: DayKey, today: DayKey, soonDays: number = SOON_DAYS): PaymentStatus {
  const left = daysBetween(today, dueDate);
  if (left < 0) return 'overdue';
  if (left <= soonDays) return 'soon';
  return 'ok';
}

export type PlanDuration = 'DAY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export function addDays(day: DayKey, n: number): DayKey {
  return fmt(new Date(parse(day).getTime() + n * 86_400_000));
}

/** Nuevo "pagado hasta" al registrar un pago: suma la duración del plan. */
export function dueAfterPlan(currentDue: DayKey, duration: PlanDuration): DayKey {
  switch (duration) {
    case 'DAY':
      return addDays(currentDue, 1);
    case 'QUARTERLY':
      return addMonths(currentDue, 3);
    case 'YEARLY':
      return addMonths(currentDue, 12);
    default:
      return addMonths(currentDue, 1);
  }
}

/** Precio mensual equivalente de un plan (el pase de un día no es recurrente). */
export function monthlyEquivalent(price: number, duration: PlanDuration): number {
  if (duration === 'DAY') return 0;
  if (duration === 'QUARTERLY') return Math.round(price / 3);
  if (duration === 'YEARLY') return Math.round(price / 12);
  return price;
}

/**
 * "Marcar como pagado" extiende UN mes desde el vencimiento actual (no desde hoy):
 * si el socio debía dos meses y paga uno, sigue debiendo uno. Así el gym no pierde
 * el cobro de los meses atrasados sin darse cuenta.
 */
export function nextDueDate(currentDue: DayKey): DayKey {
  return addMonths(currentDue, 1);
}

export interface MemberLifecycle {
  leaveDate: DayKey | null;
  deletedAt: Date | null;
}

/** Socio activo = no eliminado y, si pidió la baja, todavía no llegó la fecha. */
export function isActiveMember(m: MemberLifecycle, today: DayKey): boolean {
  if (m.deletedAt) return false;
  return !m.leaveDate || today <= m.leaveDate;
}

/**
 * Solo se puede eliminar a un socio cuando su baja ya se cumplió (pasó el fin de
 * mes en que la pidió). Antes de eso, la única opción es "Dar de baja al fin de
 * mes" — para no perder el cobro del mes en curso.
 */
export function canDeleteMember(m: MemberLifecycle, today: DayKey): boolean {
  return !m.deletedAt && m.leaveDate !== null && today > m.leaveDate;
}

export function canUndoPayment(createdAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - createdAt.getTime() <= PAYMENT_UNDO_WINDOW_MS;
}

export type PlanTier = 'S' | 'M' | 'L';

/** Plan de Recallyah según socios activos: hasta 25 / 26 a 120 / más de 120. */
export function planTier(activeMembers: number): PlanTier {
  if (activeMembers <= 25) return 'S';
  if (activeMembers <= 120) return 'M';
  return 'L';
}

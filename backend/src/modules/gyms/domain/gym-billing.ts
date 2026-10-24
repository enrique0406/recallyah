// Seguimiento de cobro de un gimnasio (lo marca Recallyah a mano en el backoffice).
//
//  - Prueba: 14 días desde que se crea el gimnasio.
//  - "Pagado hasta": fecha que Recallyah anota al cobrar.
//  - Vencido: 5 días de gracia (todo normal) y después solo lectura.
//  - Suspendido: lo decide Recallyah (`disabledAt`); no se borra nada.

export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 5;

export type BillingStage = 'trial' | 'active' | 'grace' | 'readonly' | 'suspended';
export type SetupStage = 'registered' | 'configuring' | 'ready';

const DAY = 86_400_000;

/** Fecha (UTC) en YYYY-MM-DD. */
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

export function billingStage(g: { createdAt: Date; paidUntil: Date | null; disabledAt: Date | null }, today: string) {
  const trialEnds = dayKey(new Date(g.createdAt.getTime() + TRIAL_DAYS * DAY));
  const coveredUntil = g.paidUntil ? dayKey(g.paidUntil) : trialEnds;
  const overdueDays = Math.max(0, daysBetween(coveredUntil, today));
  let stage: BillingStage;
  if (g.disabledAt) stage = 'suspended';
  else if (overdueDays === 0) stage = g.paidUntil ? 'active' : 'trial';
  else stage = overdueDays <= GRACE_DAYS ? 'grace' : 'readonly';
  return { stage, coveredUntil, overdueDays, daysLeft: Math.max(0, daysBetween(today, coveredUntil)) };
}

/** Dónde va en la puesta en marcha: sin datos del dueño, armándose, o lista para trabajar. */
export function setupStage(g: { ownerPhone: string | null }, stepsDone: number, stepsTotal: number): SetupStage {
  if (!g.ownerPhone) return 'registered';
  return stepsDone >= stepsTotal ? 'ready' : 'configuring';
}

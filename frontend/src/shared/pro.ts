import { notifyError } from '@/shared/ui/toast';
import { getUser } from '@/data/auth';

// Límites del PLAN GRATIS, centralizados (un solo lugar para enforcar + el copy
// del modal de Pro). Quién los aplica:
//   - routines / habits / events: cupo POR TIPO de elementos activos
//     (2 rutinas · 5 hábitos · 3 eventos, Oscar, oct 2026) → data/store.addItem
//   - stepsPerRoutine: mini hábitos por rutina → data/store.addStep
//   - tags:   tope del plan gratis; Pro sube a MAX_TAGS_PRO (data/tagStore), que
//             es el tamaño de la paleta: el color es único por tag, no hay más
//   - aiWords: palabras por pedido de la IA por voz/texto → el asistente
export const FREE_LIMITS = {
  routines: 2,
  habits: 5,
  events: 3, // eventos de fecha fija (calendario)
  stepsPerRoutine: 3,
  tags: 5,
  aiPerMonth: 5, // pedidos MENSUALES a la IA del plan gratis (lo aplica AiQuotaGuard en el backend)
  aiWords: 50,
} as const;

// Lo que destraba Pro. Los dos que NO son infinitos, y por qué:
//  · tags: el color es único por tag en la DB → el techo es la paleta (MAX_TAGS_PRO).
//  · aiPerDay: 100 es un tope de COSTO (una cuenta robada no quema la API), no de
//    precio. Espeja PRO_AI_DAILY del backend.
export const PRO_AI_DAILY = 100;

// ¿El usuario actual es Pro? Lee el estado real de la sesión (getUser). Los 3
// gates del plan gratis (eventos, tags, palabras de IA) consultan esto al actuar,
// así que en cuanto el usuario activa Pro dejan de bloquear.
export function isPro(): boolean {
  return getUser()?.isPro ?? false;
}

// Link de pago del plan Pro (Paddle / Stripe / etc.). Configurable en
// frontend/.env (VITE_PRO_CHECKOUT_URL). Hoy se abre como link; cuando se
// integre Paddle.js, este helper pasa a abrir el overlay (ver PADDLE.md).
export const PRO_CHECKOUT_URL = (
  (import.meta.env as Record<string, string | undefined>).VITE_PRO_CHECKOUT_URL ?? ''
).trim();

// Abre el checkout del plan Pro. Si no hay link configurado, avisa.
export function openProCheckout(): void {
  if (PRO_CHECKOUT_URL) {
    window.open(PRO_CHECKOUT_URL, '_blank', 'noopener,noreferrer');
  } else {
    notifyError('Falta configurar el link de pago (VITE_PRO_CHECKOUT_URL).');
  }
}

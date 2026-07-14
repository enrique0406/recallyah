import { notifyError } from '@/shared/ui/toast';
import { getUser } from '@/data/auth';

// Límites del PLAN GRATIS, centralizados (un solo lugar para enforcar + el copy
// del modal de Pro). Quién los aplica:
//   - events: rutinas + hábitos ACTIVOS combinados → data/store.addItem
//   - tags:   tope del plan gratis; Pro sube a MAX_TAGS_PRO (data/tagStore), que
//             es el tamaño de la paleta: el color es único por tag, no hay más
//   - aiWords: palabras por pedido de la IA por voz/texto → el asistente
export const FREE_LIMITS = {
  events: 10, // cupo ÚNICO: hábitos + rutinas + eventos de calendario (FREE_ITEM_LIMIT)
  tags: 5,
  aiPerDay: 3, // pedidos diarios a la IA (lo aplica AiQuotaGuard en el backend)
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

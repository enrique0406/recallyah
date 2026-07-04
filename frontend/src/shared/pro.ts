import { notifyError } from '@/shared/ui/toast';

// Límites del PLAN GRATIS, centralizados (un solo lugar para enforcar + el copy
// del modal de Pro). Quién los aplica:
//   - events: rutinas + hábitos ACTIVOS combinados → data/store.addItem
//   - tags:   espeja MAX_TAGS (data/tagStore) → bloqueo al crear tags
//   - aiWords: palabras por pedido de la IA por voz/texto → el asistente
export const FREE_LIMITS = {
  events: 15,
  tags: 5,
  aiWords: 50,
} as const;

// Todavía no hay checkout activo, así que NADIE es Pro: los límites del plan
// gratis aplican a todos y al toparse se ofrece Pro. Centralizado acá para
// activarlo (devolver true según la suscripción real) cuando exista el pago.
export function isPro(): boolean {
  return false;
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

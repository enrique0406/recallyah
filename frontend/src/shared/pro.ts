import { notifyError } from '@/shared/ui/toast';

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

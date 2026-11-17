// Datos de contacto de Recallyah para gimnasios (landing y /board/gimnasios).

/** WhatsApp del equipo, formato internacional sin "+" ni espacios. */
export const WHATSAPP_NUMBER = '50686644108';
export const WHATSAPP_DISPLAY = '+506 8664 4108';
export const CONTACT_EMAIL = 'recalliaofficial@gmail.com';

export const SOCIALS = {
  instagram: { url: 'https://www.instagram.com/recallyah', handle: '@recallyah' },
  tiktok: { url: 'https://www.tiktok.com/@recallyah', handle: '@recallyah' },
} as const;

/**
 * Dirección del panel (Recallyah Board) a donde lleva "Iniciar sesión". En producción se define con
 * VITE_BOARD_URL en Vercel; si falta, usa el subdominio previsto.
 */
const isLocal = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
export const BOARD_URL =
  (import.meta.env.VITE_BOARD_URL as string | undefined) ?? (isLocal ? 'http://localhost:5191' : 'https://board.recallyah.com');

/** Ruta pública de la página para gimnasios. */
export const GYM_PAGE_PATH = '/board/gimnasios';

export const waLink = (text: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

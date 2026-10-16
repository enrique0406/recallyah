// Datos de contacto de Recallyah para gimnasios (landing y /board/gimnasios).

/** WhatsApp del equipo, formato internacional sin "+" ni espacios. */
export const WHATSAPP_NUMBER = '50686644108';
export const WHATSAPP_DISPLAY = '+506 8664 4108';
export const CONTACT_EMAIL = 'recalliaofficial@gmail.com';

export const SOCIALS = {
  instagram: { url: 'https://www.instagram.com/recallyah', handle: '@recallyah' },
  tiktok: { url: 'https://www.tiktok.com/@recallyah', handle: '@recallyah' },
} as const;

/** Ruta pública de la página para gimnasios. */
export const GYM_PAGE_PATH = '/board/gimnasios';

export const waLink = (text: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

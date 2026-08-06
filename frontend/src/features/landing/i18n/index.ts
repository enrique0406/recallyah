import type { Lang } from '@/i18n/language';
import type { LandingCopy } from './types';
import es from './es';
import en from './en';
import pt from './pt';
import fr from './fr';
import de from './de';

// Se completa a medida que se traduce (ver frontend/src/features/landing/i18n/*.ts).
// Mientras un idioma no tenga archivo propio, `getLandingCopy` cae a español: nunca
// se rompe, en el peor caso se ve en el idioma equivocado.
const LANDING_I18N: Partial<Record<Lang, LandingCopy>> = { es, en, pt, fr, de };

export function getLandingCopy(lang: Lang): LandingCopy {
  return LANDING_I18N[lang] ?? es;
}

export type { LandingCopy };

// Copia de recallyah-mono/apps/mobile/src/features/onboarding (misma lógica en la app y la web).
import type { TFunction } from "i18next";
import {
  CATEGORIA_SLUG,
  METAS_PREDEFINIDAS_POR_CATEGORIA,
  asCategoria,
  asMomento,
  slugMomento,
} from "./rules";

export function insigniaLocalizada(
  categoria: string,
  momentoDia: string,
  fallback: string,
  tr: TFunction,
): string {
  const cat = asCategoria(categoria);
  const mom = asMomento(momentoDia);
  if (!cat || !mom) return fallback;
  return `${tr(`onboarding.arquetipos.${CATEGORIA_SLUG[cat]}`)} ${tr(
    `onboarding.adjetivos.${slugMomento(mom)}`,
  )}`;
}

export function metaLocalizada(categoria: string, metaTresMeses: string, tr: TFunction): string {
  const cat = asCategoria(categoria);
  if (!cat) return metaTresMeses;
  const idx = METAS_PREDEFINIDAS_POR_CATEGORIA[cat].indexOf(metaTresMeses);
  if (idx < 0) return metaTresMeses;
  return tr(`onboarding.metas.${CATEGORIA_SLUG[cat]}.${idx}`, { defaultValue: metaTresMeses });
}

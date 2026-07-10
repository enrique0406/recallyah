// Resolución del copy con fallback por personaje + interpolación de params.
//   resolveKey: notifications.{characterId}.{cat}.{variant} → .default.{cat}.{variant}
import { ES_CATALOG, type CopyEntry } from './catalog';
import type { CharacterId, NotificationCategory } from './types';

// Parsea 'notifications.streak_saver.v3' → { category, variant }.
// Tolerante: si no trae el prefijo 'notifications.', usa los dos últimos
// segmentos. La categoría con guion bajo (streak_saver) queda intacta.
export function parseI18nKey(i18nKey: string): { category: string; variant: string } {
  const parts = i18nKey.split('.');
  const variant = parts[parts.length - 1] ?? '';
  const category = parts[parts.length - 2] ?? '';
  return { category, variant };
}

// Interpola `{clave}` y, además, elige la forma correcta con
// `{clave:singular|plural}`: usa el singular cuando el valor numérico es 1.
// Sirve tanto para sustantivos ("1 hábito" / "3 hábitos") como para verbos
// ("nos separa" / "nos separan").
function interpolate(text: string, params: Record<string, string | number>): string {
  return text.replace(
    /\{(\w+)(?::([^|{}]*)\|([^{}]*))?\}/g,
    (_, key: string, one: string | undefined, many: string | undefined) => {
      const v = params[key];
      if (one !== undefined) return Number(v) === 1 ? one : (many ?? '');
      return v === undefined || v === null ? '' : String(v);
    },
  );
}

// Busca la entrada con fallback al personaje 'default'.
function lookup(
  characterId: CharacterId,
  category: string,
  variant: string,
): CopyEntry | null {
  const charEntry = ES_CATALOG[characterId]?.[category]?.[variant];
  if (charEntry) return charEntry;
  return ES_CATALOG.default?.[category]?.[variant] ?? null;
}

export interface ResolvedCopy {
  title: string;
  body: string;
  tag?: string;
}

// Etiqueta corta opcional del toast (chip), derivada de categoría/variante.
function tagFor(category: NotificationCategory, variant: string): string | undefined {
  switch (category) {
    case 'milestone': {
      const n = variant.replace(/^d/, '');
      return n ? `DÍA ${n}` : 'HITO';
    }
    case 'skin_unlock':
      return 'DESBLOQUEO';
    case 'skin_teaser':
      return 'PRONTO';
    case 'weekly':
      return 'SEMANA';
    case 'evolution':
      return 'EVOLUCIÓN';
    case 'day_end':
      return 'FIN DEL DÍA';
    default:
      return undefined;
  }
}

// Resuelve copy + tag a partir de la notificación del motor.
export function resolveCopy(
  category: NotificationCategory,
  i18nKey: string,
  params: Record<string, string | number>,
  characterId: CharacterId = 'default',
): ResolvedCopy {
  const { variant } = parseI18nKey(i18nKey);
  const entry =
    lookup(characterId, category, variant) ??
    // último recurso: primera variante de la categoría en default
    Object.values(ES_CATALOG.default?.[category] ?? {})[0] ??
    { title: 'Recallyah', body: '' };
  return {
    title: interpolate(entry.title, params),
    body: interpolate(entry.body, params),
    tag: tagFor(category, variant),
  };
}

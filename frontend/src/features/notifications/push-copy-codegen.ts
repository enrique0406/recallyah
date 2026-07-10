// Generador del catálogo de copys del PUSH del backend a partir de ESTE paquete
// (catalog.ts es la fuente de verdad). Función PURA: recibe el catálogo y
// devuelve el contenido completo de backend/.../domain/push-copy.ts como string.
// Sin I/O (para poder testearla): el script scripts/generate-push-copy.ts hace
// la escritura, y push-copy-sync.test.ts la usa para detectar drift.
import type { CharacterCatalog } from './catalog';

const HEADER = `// ⚠️ AUTOGENERADO — NO EDITAR A MANO.
// Fuente de verdad: frontend/src/features/notifications/catalog.ts
// Regenerar:  cd frontend && npm run gen:push-copy
// Un test (frontend push-copy-sync.test.ts) falla si este archivo quedó viejo.
/* eslint-disable */
import type { CharacterId, NotificationCategory } from './notification.types';

interface CopyEntry {
  title: string;
  body: string;
}
type CharacterCatalog = Record<string, Record<string, Record<string, CopyEntry>>>;`;

// String.raw: preserva los backslashes del regex sin tener que duplicarlos.
const FOOTER = String.raw`// Interpola {clave} y elige la forma correcta con {clave:singular|plural}
// (singular cuando el valor numérico es 1). Igual que el frontend.
function interpolate(text: string, params: Record<string, string | number>): string {
  return text.replace(
    /\{(\w+)(?::([^|{}]*)\|([^{}]*))?\}/g,
    (_, k: string, one: string | undefined, many: string | undefined) => {
      const v = params[k];
      if (one !== undefined) return Number(v) === 1 ? one : (many ?? '');
      return v === undefined || v === null ? '' : String(v);
    },
  );
}

// Resuelve {title, body} con fallback por personaje (igual que el frontend).
export function resolvePushCopy(
  category: NotificationCategory,
  i18nKey: string,
  params: Record<string, string | number>,
  characterId: CharacterId,
): CopyEntry {
  const variant = i18nKey.split('.').pop() ?? '';
  const entry =
    ES_CATALOG[characterId]?.[category]?.[variant] ??
    ES_CATALOG.default?.[category]?.[variant] ??
    Object.values(ES_CATALOG.default?.[category] ?? {})[0] ??
    { title: 'Recallyah', body: '' };
  return {
    title: interpolate(entry.title, params),
    body: interpolate(entry.body, params),
  };
}`;

// String literal single-quoted con escape de \ y '.
function q(s: string): string {
  return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function serializeCatalog(catalog: CharacterCatalog): string {
  const lines: string[] = ['const ES_CATALOG: CharacterCatalog = {'];
  for (const character of Object.keys(catalog)) {
    lines.push(`  ${character}: {`);
    const categories = catalog[character];
    for (const category of Object.keys(categories)) {
      lines.push(`    ${category}: {`);
      const variants = categories[category];
      for (const variant of Object.keys(variants)) {
        const { title, body } = variants[variant];
        lines.push(`      ${variant}: { title: ${q(title)}, body: ${q(body)} },`);
      }
      lines.push('    },');
    }
    lines.push('  },');
  }
  lines.push('};');
  return lines.join('\n');
}

// Contenido completo del archivo backend/.../domain/push-copy.ts (termina en \n).
export function generatePushCopySource(catalog: CharacterCatalog): string {
  return [HEADER, '', serializeCatalog(catalog), '', FOOTER, ''].join('\n');
}

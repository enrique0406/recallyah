import type { Item, Tag } from "@recallyah/schemas";

// Color de acento cuando un item no tiene tag (o el tag no está en el
// snapshot, caso raro): el "flame" de los widgets 4×2 nuevos, no el accent
// navy de la app — estos widgets tienen su propia identidad visual (ver
// recallyah-widgets-4x2.html), separada de la paleta por-skin de
// RecallyahStatus y del navy fijo que tenía RecallyahEvents.
export const WIDGET_FALLBACK_COLOR = "#F5A524";

// Color del tag de un item: el primero de `tags` (o el legado `tag` singular
// si el array nuevo viene vacío), resuelto contra `snapshot.tags`. Sin tag
// conocido: undefined (el caller decide el fallback — no todos los widgets
// quieren el mismo).
export function colorOfItem(
  item: Pick<Item, "tags" | "tag">,
  tags: readonly Tag[],
): string | undefined {
  const name = item.tags[0] ?? item.tag;
  if (!name) return undefined;
  return tags.find((t) => t.name === name)?.color;
}

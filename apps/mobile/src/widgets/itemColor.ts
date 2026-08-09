import type { Item, Tag } from "@recallyah/schemas";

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

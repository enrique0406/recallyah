import type { Tag } from "@recallyah/schemas";

// Texto a mostrar sin los #hashtags (ya se ven como chips). Portado de
// frontend/src/domain/tags.ts. Colapsa espacios sobrantes.
export function stripTags(text: string): string {
  return text
    .replace(/(^|\s)#[\p{L}\d_-]+/gu, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// "#ef4444" -> "239,68,68" (para derivar el color del texto con tagInk).
export function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r},${g},${b}`;
}

// Color (hex) de un tag por nombre, según el store de tags del snapshot.
// null si el tag no está en la lista (fallback al acento en el chip).
export function colorForTag(name: string, tags: Tag[]): string | null {
  return tags.find((t) => t.name === name)?.color ?? null;
}

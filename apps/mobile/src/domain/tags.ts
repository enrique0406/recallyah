// Normaliza lo que la persona escribe (#Gym → "gym"). MISMO criterio que el
// backend (`normalizeTagName` en tag.entity.ts) y la web (`tagStore.ts`), para
// que la clave sea idéntica en los tres lados: si acá faltara el `replace` del
// '#' inicial, un nombre tecleado como "#Trabajo" quedaría trackeado en el
// cliente como "#trabajo" mientras el server lo guarda como "trabajo" —
// mismatch de claves que deja el tag creado pero irreconciliable en el picker.
export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, "").trim().toLowerCase();
}

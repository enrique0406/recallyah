// Entidad de dominio Tag (etiqueta del PLAN GRATIS): nombre + color, por usuario.
export interface TagEntity {
  id: string;
  userId: string;
  name: string;
  color: string;
}

// Datos de creación. El cliente (local-first) genera el id; el server lo respeta.
export interface CreateTagData {
  id?: string;
  name: string;
  color: string;
}

// Topes por plan. PRO = tamaño de la paleta (12 colores): la unicidad de color
// en DB (@@unique([userId, color])) hace que un color = un tag, así que 12 es el
// techo REAL, no una decisión de precio. Si se amplía la paleta, sube este número
// (y el de la paleta de los dos clientes: `frontend/src/domain/tags.ts` y
// `apps/mobile/src/theme/theme.ts`).
export const MAX_TAGS_FREE = 5;
export const MAX_TAGS_PRO = 12;

// Normaliza lo que la persona escribe (#Gym → "gym"). MISMO criterio que el
// front (normalizeTagName) para que la clave sea idéntica de los dos lados.
export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase();
}

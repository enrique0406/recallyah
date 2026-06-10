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

// Tope del PLAN GRATIS. La unicidad de color en DB ya acota a 5; este número da
// el error 'cap' explícito y, en PRO, será lo único que cambie.
export const MAX_TAGS_FREE = 5;

// Normaliza lo que la persona escribe (#Gym → "gym"). MISMO criterio que el
// front (normalizeTagName) para que la clave sea idéntica de los dos lados.
export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase();
}

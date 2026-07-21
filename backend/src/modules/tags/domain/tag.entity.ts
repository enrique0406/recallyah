// Entidad de dominio Tag (etiqueta del PLAN GRATIS): nombre + color, por usuario.
export interface TagEntity {
  id: string;
  userId: string;
  name: string;
  color: string;
  /** Skin equipado (id del catálogo de skins), o null = solo color. */
  skinId: string | null;
}

// Datos de creación. El cliente (local-first) genera el id; el server lo respeta.
export interface CreateTagData {
  id?: string;
  name: string;
  color: string;
}

// Topes por plan. Son DECISIONES DE PRODUCTO, no consecuencias de la paleta.
//
// Antes 12 coincidía con el largo de la paleta y el comentario decía que ese era
// "el techo REAL". Dejó de valer: la paleta crece con los colores que se compran
// con geckcoin, y el cupo NO se mueve con ella. La regla es:
//
//   Pro define CUÁNTAS etiquetas. Las monedas definen CÓMO SE VEN.
//
// Los dos clientes espejan estos números como literales (`tagStore.ts` en web,
// `features/config/pro.ts` en móvil). Si cambian acá, cambian allá.
export const MAX_TAGS_FREE = 5;
export const MAX_TAGS_PRO = 12;

// Normaliza lo que la persona escribe (#Gym → "gym"). MISMO criterio que el
// front (normalizeTagName) para que la clave sea idéntica de los dos lados.
export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase();
}

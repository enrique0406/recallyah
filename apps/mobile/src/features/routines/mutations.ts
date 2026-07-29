import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@recallyah/api-client";
import type { DataSnapshot, HabitTarget, Weekday } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { SNAPSHOT_KEY } from "../habits/api";
import { showPro, usePlan } from "../config/pro";
import { BASE_COLORS } from "../../theme/theme";

// Payload de creación de un item (el server genera id/createdAt).
export interface NewItemInput {
  text: string;
  startTime?: string;
  // null en un PATCH borra el campo (undefined lo omitiría → quedaría stale).
  endTime?: string | null;
  reminderTime?: string | null;
  days?: Weekday[];
  isHabit: boolean;
  target?: HabitTarget;
  order: number;
  archived: boolean;
  /** Fecha fija "YYYY-MM-DD" → evento de calendario (en vez de rutina/hábito). */
  date?: string | null;
}

// Mutaciones de items/tags para Rutinas. Reconcilian invalidando el snapshot
// (no optimistic salvo el toggle, que ya lo tiene). Espeja el store del web:
// crear item → resolver/crear tags → adjuntar item_tags (sin carrera, el item ya
// existe en el server).
export function useItemMutations() {
  const qc = useQueryClient();
  const { maxTags } = usePlan();
  const invalidate = () => qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });

  // Resuelve nombres de tag → ids, creando los que falten con el primer color
  // libre de la paleta. Devuelve los ids a adjuntar.
  async function resolveTagIds(names: string[]): Promise<string[]> {
    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const existing = snap?.tags ?? [];
    const nameToId = new Map(existing.map((t) => [t.name, t.id]));
    const used = new Set(existing.map((t) => t.color));
    let count = existing.length;
    const ids: string[] = [];
    for (const raw of names) {
      const name = raw.trim().toLowerCase();
      if (!name) continue;
      let id = nameToId.get(name);
      if (!id) {
        // Tope del PLAN, no de la paleta: en gratis (5) sobran colores libres,
        // así que sin este corte el POST /tags rebotaría 409 y se caería la
        // creación del item entero. Se omite el tag y se ofrece Pro.
        if (count >= maxTags) {
          showPro("tags");
          continue;
        }
        // SOLO colores base: un tag creado sin elegir color no puede aterrizar en
        // uno de paquete que el usuario no compró (el backend lo rechazaría con
        // 'color-locked'). Los pagos se eligen a mano en el picker de estilo.
        const color = BASE_COLORS.find((c) => !used.has(c.value))?.value;
        if (!color) continue; // base agotada (no debería: count ya cortó antes)
        used.add(color);
        count++;
        const tag = await api.request<{ id: string }>("/tags", {
          method: "POST",
          body: { name, color },
        });
        id = tag.id;
        nameToId.set(name, id);
      }
      ids.push(id);
    }
    return ids;
  }

  // POST /items + (si trae) PUT de tags YA resueltos a id. Compartido por
  // `createItem` (un item, resuelve sus tags por nombre) y `createItemsBatch`
  // (varios items, tags resueltos una sola vez para todo el lote — ver abajo).
  async function createItemRaw(input: NewItemInput, tagIds: string[]): Promise<void> {
    // Red de seguridad del tope: los gates de la UI miran el snapshot cacheado,
    // que puede estar viejo (creaste en otro device, o `isPro` quedó stale). El
    // server es la verdad: su 403 abre la hoja Pro en vez de un "no se pudo
    // guardar" genérico. Se relanza igual para que el caller aborte.
    const item = await api
      .request<{ id: string }>("/items", { method: "POST", body: input })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 403) showPro("events");
        throw e;
      });
    if (tagIds.length) {
      await api.request(`/items/${item.id}/tags`, { method: "PUT", body: { tagIds } });
    }
  }

  async function createItem(input: NewItemInput, tags: string[]): Promise<void> {
    const tagIds = tags.length ? await resolveTagIds(tags) : [];
    await createItemRaw(input, tagIds);
    invalidate();
  }

  // Crea VARIOS items de una sola vez (plantillas del onboarding: un toque
  // suelta 2-4 bloques juntos). Llamar `createItem` una vez por bloque, cada
  // una esperando su propia resolución de tags + POST + PUT antes de arrancar
  // la siguiente, hacía que N bloques pagaran N round-trips SECUENCIALES — en
  // una red real (no localhost) eso se siente como que el onboarding "no
  // responde" varios segundos.
  //
  // Los tags se resuelven UNA vez para TODO el lote, no por bloque: además de
  // ahorrar round-trips redundantes, evita la carrera de crear el mismo tag
  // nuevo dos veces si dos bloques comparten uno (p. ej. "salud" en dos
  // bloques de "Mañana productiva") — `resolveTagIds` ya colapsa nombres
  // repetidos DENTRO de una misma llamada, cosa que no pasaba llamándola una
  // vez por bloque (el snapshot cacheado de tags no se actualiza hasta que
  // vuelve el refetch del `invalidate()` anterior).
  async function createItemsBatch(
    blocks: { input: NewItemInput; tags: string[] }[],
  ): Promise<void> {
    const allNames = blocks.flatMap((b) => b.tags);
    const resolvedIds = allNames.length ? await resolveTagIds(allNames) : [];
    const idByName = new Map<string, string>();
    allNames.forEach((raw, i) => idByName.set(raw.trim().toLowerCase(), resolvedIds[i]));

    await Promise.all(
      blocks.map(({ input, tags }) =>
        createItemRaw(
          input,
          tags
            .map((t) => idByName.get(t.trim().toLowerCase()))
            .filter((id): id is string => !!id),
        ),
      ),
    );
    invalidate();
  }

  async function updateItem(id: string, patch: Partial<NewItemInput>): Promise<void> {
    await api.request(`/items/${id}`, { method: "PATCH", body: patch });
    invalidate();
  }

  async function archiveItem(id: string): Promise<void> {
    await api.request(`/items/${id}/archive`, { method: "PATCH" });
    invalidate();
  }

  // Desarchivar. Vuelve a ocupar un cupo del plan → el server puede devolver 403
  // (y ahí ofrecemos Pro, igual que al crear).
  async function restoreItem(id: string): Promise<void> {
    await api
      .request(`/items/${id}/restore`, { method: "PATCH" })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 403) showPro("events");
        throw e;
      });
    invalidate();
  }

  // Borrado DEFINITIVO: se lleva el historial de completions del item. Archivar
  // es lo blando; esto no tiene vuelta atrás.
  //
  // Optimista (con rollback): sin esto, el cache solo se actualizaba tras el
  // invalidate() posterior, que trae los items reordenados por índice —
  // react-query recicla referencias por posición, no por id, así que TODOS los
  // items después del borrado cambiaban de referencia de golpe, rompiendo el
  // memo de cada ItemCard/HabitRow restante y disparando un re-render (con
  // reataché de gesto en SwipeRow) simultáneo de toda la lista. Sacando el item
  // del cache ANTES del invalidate, el refetch llega ya alineado por índice y
  // structuralSharing no toca ninguna referencia de más.
  async function deleteItem(id: string): Promise<void> {
    const previous = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    if (previous) {
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, {
        ...previous,
        items: previous.items.filter((it) => it.id !== id),
      });
    }
    try {
      await api.request(`/items/${id}`, { method: "DELETE" });
    } catch (e) {
      if (previous) qc.setQueryData(SNAPSHOT_KEY, previous);
      throw e;
    }
    invalidate();
  }

  // Borra un tag. withItems=false (default) solo lo despega de sus eventos;
  // withItems=true BORRA también esos eventos (definitivo).
  async function deleteTag(id: string, withItems = false): Promise<void> {
    await api.request(`/tags/${id}${withItems ? "?withItems=true" : ""}`, {
      method: "DELETE",
    });
    invalidate();
  }

  // Cambia el color/estilo de un tag. El backend valida `canUseColor` (403 con
  // code 'color-locked' si el color es de un paquete que no comprás). El hex viaja
  // en el body; el server lo guarda en tags.color (único por tag).
  async function updateTagColor(id: string, color: string): Promise<void> {
    await api.request(`/tags/${id}`, { method: "PATCH", body: { color } });
    invalidate();
  }

  // Equipa/des-equipa el skin de un tag (skinId del catálogo, o null). El backend
  // valida posesión (403 code 'skin-locked' si no lo compraste).
  async function updateTagSkin(id: string, skinId: string | null): Promise<void> {
    await api.request(`/tags/${id}/skin`, { method: "PATCH", body: { skinId } });
    invalidate();
  }

  // Reemplaza el set de tags del item (resuelve/crea por nombre, adjunta por id).
  async function setItemTags(id: string, tagNames: string[]): Promise<void> {
    const tagIds = tagNames.length ? await resolveTagIds(tagNames) : [];
    await api.request(`/items/${id}/tags`, { method: "PUT", body: { tagIds } });
    invalidate();
  }

  // Reordena items: order = índice en `orderedIds` (espeja el store del web).
  // Optimista sobre el snapshot para que la lista quede fija durante el drag.
  async function reorderItems(orderedIds: string[]): Promise<void> {
    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    if (snap) {
      const orderMap = new Map(orderedIds.map((id, i) => [id, i] as const));
      qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, {
        ...snap,
        items: snap.items.map((it) =>
          orderMap.has(it.id) ? { ...it, order: orderMap.get(it.id)! } : it,
        ),
      });
    }
    await api.request("/items/reorder", { method: "PATCH", body: { orderedIds } });
    invalidate();
  }

  return {
    createItem,
    createItemsBatch,
    updateItem,
    archiveItem,
    restoreItem,
    deleteItem,
    deleteTag,
    updateTagColor,
    updateTagSkin,
    setItemTags,
    reorderItems,
  };
}

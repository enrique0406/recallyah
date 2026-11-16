import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@recallyah/api-client";
import type { DataSnapshot, HabitTarget, Weekday } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { SNAPSHOT_KEY } from "../habits/api";
import { itemKind, showPro, usePlan } from "../config/pro";
import i18n from "../../i18n/config";
import { showMiniToast } from "../../shell/MiniToast";
import { BASE_COLORS } from "../../theme/theme";
import { normalizeTagName } from "../../domain/tags";
import { colorParaTagNuevo } from "../onboarding/rules";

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
  /** Minutos de cada repetición. Null/omitido = check normal. */
  repDurationMin?: number | null;
}

// POST /tags en vuelo por nombre normalizado, compartido entre llamadas
// concurrentes a resolveTagIds (incluso de distintas instancias del hook, ya
// que este vive a nivel de módulo). Sin esto, crear/editar dos items seguidos
// con el mismo tag nuevo (antes de que el invalidate() del primero refresque
// el snapshot cacheado) disparaba dos POST /tags con el mismo nombre: el
// segundo choca contra el @@unique([userId, name]) del backend (409
// 'exists'), sin catch, y tira abajo toda la mutación del segundo item.
const tagCreationInFlight = new Map<string, Promise<string>>();

// Mutaciones de items/tags para Rutinas. Reconcilian invalidando el snapshot
// (no optimistic salvo el toggle, que ya lo tiene). Espeja el store del web:
// crear item → resolver/crear tags → adjuntar item_tags (sin carrera, el item ya
// existe en el server).
export function useItemMutations() {
  const qc = useQueryClient();
  const { maxTags } = usePlan();
  const invalidate = () => qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });

  // Resuelve nombres de tag → ids, creando los que falten con el primer color
  // libre de la paleta. Devuelve un slot por nombre de entrada (mismo índice),
  // `undefined` donde no hay id (nombre vacío tras normalizar, o tope del plan
  // alcanzado) — así el resultado queda SIEMPRE alineado 1:1 con `names`, y un
  // caller que necesite reconstruir nombre→id (como `createItemsBatch`) no
  // corre el riesgo de desalinearse cuando algún nombre en el medio se omite.
  async function resolveTagIds(
    names: string[],
    preferredColors?: Record<string, string>,
  ): Promise<(string | undefined)[]> {
    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const existing = snap?.tags ?? [];
    const nameToId = new Map(existing.map((t) => [t.name, t.id]));
    const used = new Set(existing.map((t) => t.color));
    let count = existing.length;
    const ids: (string | undefined)[] = [];
    for (const raw of names) {
      const name = normalizeTagName(raw);
      if (!name) {
        ids.push(undefined);
        continue;
      }
      let id = nameToId.get(name);
      if (!id) {
        const pending = tagCreationInFlight.get(name);
        if (pending) {
          // Ya hay un POST /tags en curso para este nombre (otra mutación
          // concurrente): esperar su resultado en vez de duplicar el POST.
          id = await pending;
          nameToId.set(name, id);
          ids.push(id);
          continue;
        }
        // Tope del PLAN, no de la paleta: en gratis (5) sobran colores libres,
        // así que sin este corte el POST /tags rebotaría 409 y se caería la
        // creación del item entero. Se omite el tag y se ofrece Pro.
        if (count >= maxTags) {
          showPro("tags");
          ids.push(undefined);
          continue;
        }
        // Color pedido (onboarding) si está libre; si no, fallbacks de la spec;
        // si tampoco, primer color base libre — mismo camino que una creación
        // manual sin color elegido.
        const wanted = preferredColors?.[name];
        const color =
          (wanted ? colorParaTagNuevo(wanted, used) : undefined) ??
          BASE_COLORS.find((c) => !used.has(c.value))?.value;
        if (!color) {
          ids.push(undefined); // paleta agotada (no debería: count ya cortó antes)
          continue;
        }
        used.add(color);
        count++;
        const creation = api
          .request<{ id: string }>("/tags", { method: "POST", body: { name, color } })
          .then((tag) => tag.id)
          .finally(() => tagCreationInFlight.delete(name));
        tagCreationInFlight.set(name, creation);
        id = await creation;
        nameToId.set(name, id);
      }
      ids.push(id);
    }
    return ids;
  }

  const resolveTagIdList = async (
    names: string[],
    preferredColors?: Record<string, string>,
  ): Promise<string[]> =>
    (await resolveTagIds(names, preferredColors)).filter((id): id is string => !!id);

  // POST /items + (si trae) PUT de tags YA resueltos a id. Compartido por
  // `createItem` (un item, resuelve sus tags por nombre) y `createItemsBatch`
  // (varios items, tags resueltos una sola vez para todo el lote — ver abajo).
  async function createItemRaw(input: NewItemInput, tagIds: string[]): Promise<string> {
    // Red de seguridad del tope: los gates de la UI miran el snapshot cacheado,
    // que puede estar viejo (creaste en otro device, o `isPro` quedó stale). El
    // server es la verdad: su 403 abre la hoja Pro en vez de un "no se pudo
    // guardar" genérico. Se relanza igual para que el caller aborte.
    const item = await api
      .request<{ id: string }>("/items", { method: "POST", body: input })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 403) showPro(itemKind(input));
        throw e;
      });
    if (tagIds.length) {
      // El item ya existe en el server aunque este PUT falle (blip de red,
      // timeout). Si no se invalida acá, el item queda "fantasma": creado de
      // verdad pero invisible en la UI hasta el próximo refetch completo, sin
      // sus tags. Se invalida SIEMPRE que el POST haya tenido éxito y se
      // relanza el error para que el caller siga avisando la falla.
      await api
        .request(`/items/${item.id}/tags`, { method: "PUT", body: { tagIds } })
        .catch((e: unknown) => {
          invalidate();
          throw e;
        });
    }
    return item.id;
  }

  async function createItem(
    input: NewItemInput,
    tags: string[],
    preferredColors?: Record<string, string>,
  ): Promise<string> {
    const tagIds = tags.length ? await resolveTagIdList(tags, preferredColors) : [];
    const id = await createItemRaw(input, tagIds);
    invalidate();
    return id;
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
    preferredColors?: Record<string, string>,
  ): Promise<void> {
    const allNames = blocks.flatMap((b) => b.tags);
    const resolvedIds = allNames.length ? await resolveTagIds(allNames, preferredColors) : [];
    // `resolvedIds` está alineado 1:1 por índice con `allNames` (incluye
    // `undefined` en los nombres omitidos), así que el emparejamiento por
    // posición es seguro acá — es la única razón por la que no hace falta
    // `resolveTagIdList` en este caller.
    const idByName = new Map<string, string>();
    allNames.forEach((raw, i) => {
      const id = resolvedIds[i];
      if (id) idByName.set(normalizeTagName(raw), id);
    });

    await Promise.all(
      blocks.map(({ input, tags }) =>
        createItemRaw(
          input,
          tags
            .map((t) => idByName.get(normalizeTagName(t)))
            .filter((id): id is string => !!id),
        ),
      ),
    );
    invalidate();
  }

  // Las rutinas de un gimnasio las administra SOLO el gimnasio (el servidor también lo exige).
  const gymLocked = (id: string): boolean => {
    const it = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY)?.items.find((x) => x.id === id);
    if (!it?.fromGym) return false;
    showMiniToast(i18n.t("rutina.gym.bloqueada"));
    return true;
  };

  async function updateItem(id: string, patch: Partial<NewItemInput>): Promise<void> {
    if (gymLocked(id)) return;
    await api.request(`/items/${id}`, { method: "PATCH", body: patch });
    invalidate();
  }

  async function archiveItem(id: string): Promise<void> {
    if (gymLocked(id)) return;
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
    if (gymLocked(id)) return;
    // Cancela cualquier GET /data en vuelo ANTES de escribir el borrado
    // optimista: si no, esa respuesta puede aterrizar DESPUÉS (trae datos de
    // antes del borrado) y pisar el cache, "resucitando" el item hasta el
    // próximo invalidate(). Mismo mecanismo que las mutaciones optimistas de
    // completions (ver useToggleCompletion), en la dirección inversa: acá lo
    // que hay que proteger es la escritura propia, no una ajena.
    await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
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
  async function setItemTags(
    id: string,
    tagNames: string[],
    preferredColors?: Record<string, string>,
  ): Promise<void> {
    const tagIds = tagNames.length ? await resolveTagIdList(tagNames, preferredColors) : [];
    await api.request(`/items/${id}/tags`, { method: "PUT", body: { tagIds } });
    invalidate();
  }

  // Reordena items: order = índice en `orderedIds` (espeja el store del web).
  // Optimista sobre el snapshot para que la lista quede fija durante el drag.
  async function reorderItems(orderedIds: string[]): Promise<void> {
    // Ver el comentario de deleteItem: cancela un GET /data en vuelo antes de
    // escribir el reorden optimista para que no lo pise una respuesta vieja.
    await qc.cancelQueries({ queryKey: SNAPSHOT_KEY });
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
    resolveTagIds,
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

import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { useAuth } from "../../auth/AuthContext";

// Los CUATRO límites del plan gratis. Espejan lo que el backend REALMENTE aplica:
// FREE_ITEM_LIMIT=10 (items), MAX_TAGS_FREE=5 (tags), FREE_AI_DAILY=3 (guard de
// la IA). `aiWords` es el único que hoy solo vive en el cliente. Si cambian allá,
// cambian acá.
// `events` es un cupo ÚNICO de items activos: hábitos, rutinas y eventos de
// calendario salen de la misma bolsa (espeja FREE_ITEM_LIMIT del backend).
export const FREE_LIMITS = { events: 10, tags: 5, aiPerMonth: 5, aiWords: 50 } as const;

// Cupo POR TIPO del plan gratis (Oscar, 7 oct 2026; espeja FREE_LIMITS de
// backend/src/core/domain/plan-limits.ts): 2 rutinas · 5 hábitos · 3 eventos.
// La suma (10) sigue siendo `events` para los gates de lote (plantillas, IA).
export type ItemKind = "routine" | "habit" | "event";
export const FREE_KIND_LIMITS: Readonly<Record<ItemKind, number>> = { routine: 2, habit: 5, event: 3 };
export function itemKind(it: { date?: string | null; isHabit?: boolean | null }): ItemKind {
  if (it.date) return "event";
  return it.isHabit ? "habit" : "routine";
}

// Lo que destraba Pro. Ojo con los dos que NO son infinitos:
//  · tags: 12 es una decisión de producto, no un límite técnico.
//  · aiPerDay: 100 es un tope de COSTO (una cuenta robada no te quema la API),
//    no una palanca de precio. Nadie hace 100 pedidos por día de verdad.
//
// ⚠️ ANTES ERA `TAG_PALETTE.length`, y eso era una BOMBA: al agregar colores
// comprables la paleta crece, y con ella crecía el cupo de Pro sin que nadie lo
// decidiera — o sea, comprar colores con geckcoin regalaba el beneficio que Pro
// cobra con plata. Ahora es un literal, igual que en el backend
// (`tag.entity.ts`), y la paleta puede crecer sin mover el cupo.
//
// La regla del producto: Pro define CUÁNTAS etiquetas; las monedas, CÓMO SE VEN.
export const MAX_TAGS_PRO = 12;
export const PRO_AI_DAILY = 100;

/** Por qué se abrió la hoja: define el aviso de tope que se muestra arriba. */
// `frozen`: tocó un elemento congelado (exceso del plan gratis tras bajar de Pro).
// routine/habit/event/steps: tope del plan gratis por tipo y de mini hábitos.
export type ProReason = "events" | "tags" | "ai" | "aiDaily" | "frozen" | ItemKind | "steps" | null;

interface ProModalState {
  open: boolean;
  reason: ProReason;
  show: (reason?: ProReason) => void;
  hide: () => void;
}

// Store desacoplado de React (como el toaster del gecko): cualquier módulo puede
// abrir la hoja con showPro(...), incluso desde un catch de la capa de red.
export const useProModal = create<ProModalState>((set) => ({
  open: false,
  reason: null,
  show: (reason = null) => set({ open: true, reason }),
  hide: () => set({ open: false, reason: null }),
}));

/** Abre la hoja Pro desde cualquier lado (no necesita hook ni contexto). */
export function showPro(reason: ProReason = null): void {
  useProModal.getState().show(reason);
}

interface Plan {
  isPro: boolean;
  /** Items activos que cuenta el backend: rutinas + hábitos + eventos, sin archivar. */
  activeItems: number;
  tagCount: number;
  /**
   * ¿Puede crear `n` items más? Si no, abre la hoja Pro con el aviso de tope y
   * devuelve false — el caller solo tiene que hacer `if (!canAddItems()) return;`.
   */
  canAddItems: (n?: number) => boolean;
  /** ¿Puede crear uno más de este tipo? Si no, abre la hoja Pro con el aviso. */
  canAddKind: (kind: ItemKind) => boolean;
  canAddTags: (n?: number) => boolean;
  /** Tope de etiquetas de SU plan (5 gratis / 12 Pro = la paleta). */
  maxTags: number;
  /** Cupo de items que le queda (Infinity si es Pro). */
  remainingItems: number;
  /** Palabras que puede dictarle a la IA de una (Infinity si es Pro). */
  aiWordLimit: number;
}

export function usePlan(): Plan {
  const { user } = useAuth();
  // Misma queryKey que el resto: lee del caché, no dispara un fetch extra.
  const { data: snap } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot });
  const isPro = !!user?.isPro;

  const activeItems = (snap?.items ?? []).filter((it) => !it.archived).length;
  const tagCount = (snap?.tags ?? []).length;

  const gate = (used: number, cap: number, reason: ProReason) => (n = 1) => {
    if (isPro) return true;
    if (used + n <= cap) return true;
    showPro(reason);
    return false;
  };

  return {
    isPro,
    activeItems,
    tagCount,
    canAddItems: gate(activeItems, FREE_LIMITS.events, "events"),
    canAddKind: (kind) => {
      const used = (snap?.items ?? []).filter((it) => !it.archived && itemKind(it) === kind).length;
      return gate(used, FREE_KIND_LIMITS[kind], kind)();
    },
    // Ojo: el gate genérico deja pasar TODO si sos Pro, pero las etiquetas sí
    // tienen techo en Pro (la paleta). Por eso el cap propio para ese caso.
    canAddTags: (n = 1) => {
      const cap = isPro ? MAX_TAGS_PRO : FREE_LIMITS.tags;
      if (tagCount + n <= cap) return true;
      if (!isPro) showPro("tags"); // a un Pro no hay nada que venderle acá
      return false;
    },
    maxTags: isPro ? MAX_TAGS_PRO : FREE_LIMITS.tags,
    remainingItems: isPro ? Infinity : Math.max(0, FREE_LIMITS.events - activeItems),
    aiWordLimit: isPro ? Infinity : FREE_LIMITS.aiWords,
  };
}

/** Cuenta palabras de un dictado/pedido a la IA (igual que el ChatSheet del web). */
export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

import type { HabitTarget, Weekday } from "@recallyah/schemas";
import { api } from "../../lib/api";

// La IA SOLO extrae hábitos/rutinas a crear (no conversa ni edita). Devuelve
// items estructurados listos para mapear a NewItemInput. Espeja el cliente del
// web `frontend/src/data/ai.ts` (mismo endpoint, mismo shape de respuesta).
export interface ExtractedItem {
  text: string;
  isHabit: boolean;
  startTime?: string;
  endTime?: string;
  days?: Weekday[];
  tag?: string;
  target?: HabitTarget;
}

export type ExtractResult =
  | { ok: true; items: ExtractedItem[] }
  | { ok: false; message: string };

// El backend acota el texto a 500; lo cortamos también del lado del cliente.
export const MAX_INPUT_CHARS = 500;

// POST /api/ai/extract (JWT por Bearer). El backend responde 200 con `{ ok }`
// en el happy path; ante 429 (cuota diaria/burst) u otros errores el cliente
// lanza ApiError → lo convertimos al mismo shape `{ ok:false, message }` para
// que la UI tenga un único camino.
export async function extractItems(
  text: string,
  existingTags: string[] = [],
): Promise<ExtractResult> {
  try {
    return await api.request<ExtractResult>("/ai/extract", {
      method: "POST",
      body: { text: text.slice(0, MAX_INPUT_CHARS), existingTags },
    });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    const message =
      status === 429
        ? (err as { message?: string }).message ||
          "Llegaste al límite del asistente por hoy. Probá de nuevo mañana."
        : "No me pude conectar. Probá de nuevo.";
    return { ok: false, message };
  }
}

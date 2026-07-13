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
  | { ok: false; message: string; quotaExceeded?: boolean };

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
    // 429 = se acabó la cuota DIARIA del plan (3 en gratis). La UI lo distingue
    // de un error de red para ofrecer Pro en vez de "reintentá".
    if (status === 429) {
      return {
        ok: false,
        quotaExceeded: true,
        message:
          (err as { message?: string }).message ||
          "Llegaste al límite del asistente por hoy. Probá de nuevo mañana.",
      };
    }
    return { ok: false, message: "No me pude conectar. Probá de nuevo." };
  }
}

// POST /api/ai/report — marcar un resultado de la IA como ofensivo o mal extraído.
// Lo exige la política de contenido generado por IA de Google Play: tiene que
// haber una forma de reportar DESDE la app. Mandamos la entrada y la salida para
// que el reporte se pueda auditar sin depender de logs.
//
// No lanza: un reporte que falla no puede romperle la pantalla al usuario que ya
// estaba molesto con el resultado. Devuelve si se pudo o no.
export async function reportExtraction(
  inputText: string,
  output: unknown,
  reason?: string,
): Promise<boolean> {
  try {
    await api.request("/ai/report", {
      method: "POST",
      body: {
        inputText: inputText.slice(0, MAX_INPUT_CHARS),
        output: JSON.stringify(output).slice(0, 4000),
        reason: reason?.trim() ? reason.trim().slice(0, 500) : undefined,
      },
    });
    return true;
  } catch {
    return false;
  }
}

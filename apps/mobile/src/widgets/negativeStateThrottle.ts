import { File, Paths } from "expo-file-system";
import { startOfWeek, toDayKey } from "../domain/dates";
import { getWidgetTheme } from "./themes";
import type { ResolvedWidget } from "./resolveWidgetTheme";

// "No más de 2 estados negativos por semana" (WIDGETS.md sección 6): axo_offline
// y gko_vacio cansan si aparecen todos los días. Lógica pura acá; la lectura/
// escritura del contador en disco vive en WidgetSync (fase 5), vía
// expo-file-system — sin sumar AsyncStorage solo para esto.
export const NEGATIVE_THEME_IDS: ReadonlySet<string> = new Set(["axo_offline", "gko_vacio"]);

export type NegativeStateCounter = { weekStart: string; count: number };

function weekStartKey(now: Date): string {
  return toDayKey(startOfWeek(now));
}

// Contador correspondiente a `now`: si el guardado es de otra semana, arranca
// de cero (no arrastra estados negativos de semanas pasadas).
function counterForWeek(counter: NegativeStateCounter | null, now: Date): NegativeStateCounter {
  const weekStart = weekStartKey(now);
  if (counter && counter.weekStart === weekStart) return counter;
  return { weekStart, count: 0 };
}

// Degrada el tema resuelto a rana_asoma si ya se mostraron 2+ estados
// negativos esta semana, y devuelve el contador actualizado (contando el
// intento aunque se haya degradado, para no reabrir la ventana). Si el tema
// resuelto no es negativo, el contador de la semana pasa sin tocar.
export function applyNegativeThrottle(
  resolved: ResolvedWidget,
  counter: NegativeStateCounter | null,
  now: Date,
): { resolved: ResolvedWidget; counter: NegativeStateCounter | null } {
  if (!NEGATIVE_THEME_IDS.has(resolved.themeId)) {
    return { resolved, counter };
  }

  const current = counterForWeek(counter, now);
  if (current.count >= 2) {
    const fallback = getWidgetTheme("rana_asoma");
    return {
      resolved: { themeId: fallback.id, copy: fallback.copy },
      counter: { weekStart: current.weekStart, count: current.count + 1 },
    };
  }

  return {
    resolved,
    counter: { weekStart: current.weekStart, count: current.count + 1 },
  };
}

// Persistencia del contador en disco (compartida por iOS y Android — cada
// plataforma solo ve el archivo de SU propio dispositivo, así que reusar la
// misma ruta en los dos no pisa nada). Vive acá y no en cada WidgetSync.*
// para que el bug de doble conteo (ver applyNegativeThrottle) no se pueda
// reintroducir por accidente al copiar la lectura/escritura a mano.
const COUNTER_FILE = new File(Paths.document, "widget-negative-state.json");

export async function readNegativeStateCounter(): Promise<NegativeStateCounter | null> {
  if (!COUNTER_FILE.exists) return null;
  try {
    return JSON.parse(await COUNTER_FILE.text()) as NegativeStateCounter;
  } catch {
    return null;
  }
}

export function writeNegativeStateCounter(counter: NegativeStateCounter | null): void {
  if (!counter) return;
  if (!COUNTER_FILE.exists) COUNTER_FILE.create();
  COUNTER_FILE.write(JSON.stringify(counter));
}

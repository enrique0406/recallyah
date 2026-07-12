import type { QueryClient } from "@tanstack/react-query";
import { SNAPSHOT_KEY } from "../habits/api";

// Reconciliación DIFERIDA del snapshot.
//
// Antes, cada completion (toggle / +1 / día del calendario) hacía
// `invalidateQueries(SNAPSHOT_KEY)` en su onSettled → un `GET /data` completo,
// con parseo zod de items + ~950 completions + notas, y objetos nuevos que rompían
// TODOS los useMemo colgados del snapshot. Palomear 5 hábitos seguidos = 5 refetch
// + 5 invalidaciones globales, justo mientras el usuario sigue tocando.
//
// El optimistic update ya deja el cache correcto (el server solo persiste el
// conteo), así que el refetch no aporta nada inmediato: sirve para converger si
// una escritura falló silenciosamente o si otro dispositivo tocó los datos. Con
// esto se agenda UNA sola vez, cuando el usuario deja de tocar.
const QUIET_MS = 4000;

let timer: ReturnType<typeof setTimeout> | null = null;

export function scheduleSnapshotRefresh(qc: QueryClient): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void qc.invalidateQueries({ queryKey: SNAPSHOT_KEY });
  }, QUIET_MS);
}

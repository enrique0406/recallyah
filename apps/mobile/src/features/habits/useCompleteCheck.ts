import { useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot, Item } from "@recallyah/schemas";
import { SNAPSHOT_KEY } from "./api";
import { useSetCount } from "./useSetCount";
import { useCounterSheet } from "./counterSheet";
import { timesPerDayOf } from "../../domain/lens";
import { completionCountOf } from "../../domain/metrics";
import { todayKey } from "../../domain/dates";
import { playToggle } from "../../lib/sound";
import { tapHaptic, successHaptic } from "../../lib/haptics";
import { showPro } from "../config/pro";
import { celebrate } from "../celebration/confetti";

// Tocar el check de un evento (rutina o hábito): registra UNA vez (capado al
// objetivo) + háptica, y abre el medio-modal donde se puede seguir sumando si el
// hábito es de varias veces/día. Espeja useCompleteCheck del web (sin el sonido,
// que llega con el rebuild nativo). Tanto el tap del check como el swipe lo usan.
export function useCompleteCheck() {
  const setCount = useSetCount();
  const { open } = useCounterSheet();
  const qc = useQueryClient();

  return (item: Item, day: string = todayKey()) => {
    // Congelado por el plan: el backend rechaza la completion igual (403), así que
    // sin esto el check parecería funcionar y después se revertiría solo. Mejor
    // explicar por qué y ofrecer la salida.
    if (item.frozen) {
      showPro("frozen");
      return;
    }

    const snap = qc.getQueryData<DataSnapshot>(SNAPSHOT_KEY);
    const target = timesPerDayOf(item);
    const cur = completionCountOf(item.id, day, snap?.completions ?? []);

    // 1 vez/día → el check es un TOGGLE puro: marca, y si ya estaba marcado,
    // desmarca. No se abre nada.
    //
    // Antes se abría el medio-modal en TODO toque, incluso acá, donde no hay nada
    // que contar: montaba un Modal nativo entero (su KeyboardProvider, un spring y
    // un anillo animado de 600 ms) solo para decir "¡Completo! 🎉". Ese era el
    // tirón que se sentía al palomear. Ojo: el modal era además el único lugar con
    // el "−", así que sin este toggle quedarías sin forma de desmarcar.
    if (target <= 1) {
      const done = cur >= 1;
      setCount(item.id, day, done ? 0 : 1);
      playToggle(!done);
      // Confeti + háptica de logro SOLO al marcar (no al desmarcar): celebrar
      // que se quita un check se sentiría al revés.
      if (!done) {
        successHaptic();
        celebrate();
      } else {
        tapHaptic();
      }
      return;
    }

    // Varias veces/día → suma una y abre el contador para seguir sumando/restando.
    const next = Math.min(cur + 1, target);
    if (next !== cur) setCount(item.id, day, next);
    playToggle(true);
    // Solo festeja cuando esta suma COMPLETA el objetivo del día.
    if (next === target && cur < target) {
      successHaptic();
      celebrate();
    } else {
      tapHaptic();
    }
    open(item);
  };
}

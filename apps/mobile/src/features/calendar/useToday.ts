import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { nextMidnight, todayKey } from "../../domain/dates";

// "Hoy" (YYYY-MM-DD local) que se actualiza SOLO al pasar la medianoche.
//
// `todayKey()` suelto se calcula en cada render, pero nada fuerza un render a las
// 00:00: con la app abierta, la línea "Hoy es miércoles…" se quedaba en el día
// anterior hasta que algo más la redibujara. Acá hay un timer a la próxima
// medianoche y, por si el sistema congeló el timer con la app en segundo plano,
// se vuelve a mirar al regresar al primer plano.
export function useToday(): string {
  const [today, setToday] = useState(todayKey);

  useEffect(() => {
    const check = () => setToday((prev) => (prev === todayKey() ? prev : todayKey()));
    const timer = setTimeout(check, nextMidnight(new Date()).getTime() - Date.now() + 1000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [today]);

  return today;
}

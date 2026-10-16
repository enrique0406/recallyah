import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { DataSnapshot } from "@recallyah/schemas";
import { api } from "../../lib/api";
import { useAuth } from "../../auth/AuthContext";
import { todayKey } from "./dates";
import { SNAPSHOT_KEY } from "./api";
import { showStreakCheck, type StreakCheck } from "../streak/StreakModals";

/**
 * Registra el día de uso (`POST /app-days/touch`) — de donde sale la racha de
 * conexión que muestra el gecko ("N días en Recallyah").
 *
 * Por qué existe: hasta ahora el ÚNICO que registraba el día era la web. Quien
 * usaba solo el celular no dejaba ninguna fila, así que su racha se cortaba todos
 * los días y nunca pasaba de 1.
 *
 * El día va explícito y calculado en el dispositivo (hora local). Si lo omitiéramos,
 * el backend usaría la hora del SERVIDOR (UTC en el VPS) y, a partir de las 18:00
 * en Costa Rica, registraría el día equivocado — que es justo el bug que estamos
 * arreglando, pero al revés.
 *
 * Se reintenta al volver del segundo plano porque la app puede quedar abierta
 * cruzando la medianoche: sin eso, el día nuevo no se registraría hasta el próximo
 * arranque en frío.
 */
export function AppDaySync() {
  const { status } = useAuth();
  const authed = status === "authed";
  const qc = useQueryClient();
  // Último día ya registrado en ESTA sesión: evita repetir el POST en cada
  // foreground (el backend es idempotente, pero no hace falta el viaje).
  const registrado = useRef<string | null>(null);

  useEffect(() => {
    if (!authed) {
      registrado.current = null;
      return;
    }

    const touch = () => {
      const day = todayKey();
      if (registrado.current === day) return;
      registrado.current = day;
      api
        .request<{ appDays: string[]; streakSaves?: string[]; racha?: StreakCheck }>("/app-days/touch", {
          method: "POST",
          body: { day },
        })
        .then(({ appDays, streakSaves, racha }) => {
          // Refrescamos los appDays del snapshot en el acto: la racha del gecko
          // se deriva de ahí, y esperar al próximo GET /data la dejaría vieja.
          qc.setQueryData<DataSnapshot>(SNAPSHOT_KEY, (prev) =>
            prev ? { ...prev, appDays, streakSaves: streakSaves ?? prev.streakSaves } : prev,
          );
          // Racha (Parte 11): protector usado solo, o "en riesgo" (video/pago).
          if (racha) setTimeout(() => showStreakCheck(racha), 900);
        })
        .catch(() => {
          // Sin red: que el próximo foreground lo reintente.
          registrado.current = null;
        });
    };

    touch();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") touch();
    });
    return () => sub.remove();
  }, [authed, qc]);

  return null;
}

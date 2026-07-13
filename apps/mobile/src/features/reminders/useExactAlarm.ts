import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { canScheduleExactAlarms, exactAlarmSupported } from "../../../modules/exact-alarm";

/**
 * Estado del permiso de ALARMA EXACTA.
 *
 * Sin él, expo-notifications programa la alarma INEXACTA y el sistema la difiere para
 * ahorrar batería: el recordatorio de las 7:00 llega cuando al teléfono le convenga
 * (en ColorOS lo vimos correrse ~3 días).
 *
 * Se reconsulta al VOLVER A LA APP, y ese detalle es todo: Android no deja pedir este
 * permiso con un diálogo in-app —hay que mandar al usuario a Ajustes—, así que la app
 * está en segundo plano justo cuando el permiso cambia. Si no revisáramos al volver,
 * seguiríamos creyendo lo que era cierto antes de irnos.
 *
 * Vale en los dos sentidos: cubre tanto que lo CONCEDA (hay que reprogramar, porque lo
 * agendado quedó inexacto) como que lo REVOQUE (Android cancela las alarmas exactas ya
 * puestas, y hay que rehacerlas como inexactas o el recordatorio no llega nunca).
 */
export function useExactAlarm(): {
  /** ¿Se pueden programar alarmas exactas? En iOS y sin soporte nativo: true. */
  granted: boolean;
  /** ¿Tiene sentido hablarle al usuario de esto? (solo Android 12+). */
  supported: boolean;
  /** Fuerza una reconsulta (p. ej. al volver de Ajustes). */
  recheck: () => void;
} {
  const [granted, setGranted] = useState(() => canScheduleExactAlarms());

  const recheck = useCallback(() => setGranted(canScheduleExactAlarms()), []);

  useEffect(() => {
    if (!exactAlarmSupported) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") recheck();
    });
    return () => sub.remove();
  }, [recheck]);

  return { granted, supported: exactAlarmSupported, recheck };
}

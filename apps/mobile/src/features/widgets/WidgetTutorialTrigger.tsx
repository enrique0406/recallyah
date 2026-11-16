import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { SNAPSHOT_KEY, fetchSnapshot } from "../habits/api";
import { incubationDayCount } from "../../domain/pet";
import { useSkeletonWindowOpen } from "../boot/useSkeletonGate";
import { showWidgetTutorial, WIDGET_TUTORIAL_SEEN_KEY } from "./tutorialStore";
import { hasOwnEvents } from "../../widgets/ownEvents";

const MIN_DAYS = 5;

/**
 * Muestra el tutorial de "cómo agregar el widget" UNA sola vez, al quinto día
 * DISTINTO de uso — `incubationDayCount(appDays)`, el mismo conteo que usa la
 * incubación del huevo (días de calendario con la app abierta, no la racha
 * consecutiva: faltar un día no reinicia el contador).
 *
 * Solo iOS: es la única plataforma con el widget implementado (ver
 * apps/mobile/PROGRESS.md). Mostrarle esto a Android sería explicarle cómo
 * agregar algo que no existe en su teléfono.
 *
 * Mismo patrón que RemindersSync/ASKED_KEY: la clave de "ya lo vio" se marca
 * al CERRAR el tutorial (en WidgetTutorialModal), no acá — si la app se cierra
 * antes de que el usuario lo vea, se lo volvemos a mostrar la próxima vez.
 */
export function WidgetTutorialTrigger() {
  const { status } = useAuth();
  const authed = status === "authed";
  const skeletonOpen = useSkeletonWindowOpen();
  const [seen, setSeen] = useState<boolean | null>(null); // null = todavía no lo leímos
  const shownThisSession = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    void SecureStore.getItemAsync(WIDGET_TUTORIAL_SEEN_KEY)
      .then((v) => setSeen(v === "1"))
      .catch(() => setSeen(false));
  }, []);

  const { data } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: authed && Platform.OS === "ios",
  });

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    if (shownThisSession.current || seen !== false || skeletonOpen || !data) return;
    if (incubationDayCount(data.appDays) < MIN_DAYS) return;
    // Los widgets muestran solo eventos propios: sin ninguno (solo rutinas del gym) no hay nada que mostrar.
    if (!hasOwnEvents(data)) return;
    shownThisSession.current = true;
    showWidgetTutorial();
  }, [seen, skeletonOpen, data]);

  return null;
}

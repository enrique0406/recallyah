import { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { SNAPSHOT_KEY, fetchSnapshot } from "../habits/api";
import { useSkeletonWindowOpen } from "../boot/useSkeletonGate";
import { toDayKey, weekdayOf } from "../../domain/dates";
import { lastClosedWeekStart } from "./metrics";
import { showWeeklySummary, WEEKLY_SUMMARY_SEEN_KEY } from "./weeklySummaryStore";

/**
 * Muestra el resumen semanal UNA vez, al abrir la app un LUNES, si todavía no
 * se vio el resumen de la semana que acaba de cerrar (lunes a domingo
 * anteriores). La clave guardada es el day-key de ESE lunes, no un booleano —
 * ver weeklySummaryStore.ts.
 *
 * Mismo patrón que WidgetTutorialTrigger: lee SecureStore una vez al montar,
 * espera snapshot + ventana del armazón, dispara como mucho una vez por sesión.
 */
export function WeeklySummaryTrigger() {
  const { status } = useAuth();
  const authed = status === "authed";
  const skeletonOpen = useSkeletonWindowOpen();
  const [seenWeek, setSeenWeek] = useState<string | null>(null);
  const [read, setRead] = useState(false); // true cuando SecureStore ya respondió
  const shownThisSession = useRef(false);

  useEffect(() => {
    void SecureStore.getItemAsync(WEEKLY_SUMMARY_SEEN_KEY)
      .then((v) => setSeenWeek(v))
      .catch(() => setSeenWeek(null))
      .finally(() => setRead(true));
  }, []);

  const { data } = useQuery({ queryKey: SNAPSHOT_KEY, queryFn: fetchSnapshot, enabled: authed });

  useEffect(() => {
    if (shownThisSession.current || !read || skeletonOpen || !data) return;
    const today = new Date();
    if (weekdayOf(today) !== 1) return; // solo lunes
    const weekStart = toDayKey(lastClosedWeekStart(today));
    if (seenWeek === weekStart) return; // ya se mostró el de esta semana
    shownThisSession.current = true;
    showWeeklySummary(weekStart);
  }, [read, seenWeek, skeletonOpen, data]);

  return null;
}

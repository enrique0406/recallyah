import { useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { cancelAllReminders, ensureChannel, ensurePermission, syncReminders } from "./local";

// Con la app en primer plano, la notificación igual se muestra (si no, el
// recordatorio pasa desapercibido justo cuando el usuario está mirando).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Mantiene los recordatorios locales alineados con los items del snapshot y
 * lleva al usuario al lugar correcto cuando toca la notificación.
 */
export function RemindersSync() {
  const { status } = useAuth();
  const router = useRouter();
  const authed = status === "authed";

  const { data } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: authed,
  });

  // Reprograma cuando cambian los items (crear, editar hora, archivar).
  const items = data?.items;
  const signature = useRef<string>("");

  useEffect(() => {
    if (!authed) {
      void cancelAllReminders();
      signature.current = "";
      return;
    }
    if (!items) return;

    // Solo lo que afecta a un recordatorio: reprogramar en cada refetch del
    // snapshot (cada palomeo lo invalida) sería tirar y rehacer sin motivo.
    // Incluye startTime (va en el cuerpo) e isHabit (decide el destino del toque):
    // si cambian sin tocar el recordatorio, la notificación quedaría stale.
    const next = items
      .filter((it) => !it.archived && it.reminderTime)
      .map(
        (it) =>
          `${it.id}|${it.reminderTime}|${it.date ?? ""}|${(it.days ?? []).join(",")}|${it.startTime ?? ""}|${it.isHabit ? "h" : ""}|${it.text}`,
      )
      .sort()
      .join(";");
    if (next === signature.current) return;
    signature.current = next;

    void (async () => {
      await ensureChannel();
      if (!(await ensurePermission())) return;
      await syncReminders(items);
    })();
  }, [authed, items]);

  // Toque en la notificación: abre el hábito o la lista de rutinas.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        itemId?: string;
        isHabit?: boolean;
      };
      if (data?.isHabit && data.itemId) router.push(`/habito/${data.itemId}`);
      else router.push("/");
    });
    return () => sub.remove();
  }, [router]);

  return null;
}

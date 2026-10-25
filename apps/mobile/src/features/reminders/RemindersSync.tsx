import { useEffect, useRef, useState } from "react";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { fetchSnapshot, SNAPSHOT_KEY } from "../habits/api";
import { useSkeletonWindowOpen } from "../boot/useSkeletonGate";
import { cancelAllReminders, ensureChannel, ensurePermission, syncReminders } from "./local";
import { syncPushToken } from "../notifications/pushToken";
import { useExactAlarm } from "./useExactAlarm";
import { ExactAlarmSheet } from "./ExactAlarmSheet";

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

// Si ya le explicamos lo del permiso de alarma exacta y dijo "Ahora no", no se lo
// volvemos a preguntar. Puede activarlo cuando quiera desde Ajustes del sistema.
const ASKED_KEY = "recallyah.exact-alarm-asked";

/**
 * Mantiene los recordatorios locales alineados con los items del snapshot y lleva al
 * usuario al lugar correcto cuando toca la notificación.
 *
 * También administra el permiso de ALARMA EXACTA (Android 12+), que es lo que decide
 * si el recordatorio llega a horario o cuando el sistema tenga ganas.
 */
export function RemindersSync() {
  const { status } = useAuth();
  const router = useRouter();
  const authed = status === "authed";
  const { granted, supported } = useExactAlarm();
  // Igual que los toasts del gecko: nada le habla al usuario por encima del armazón
  // de carga. El orden es splash → armazón → contenido → recién ahí, pedidos.
  const skeletonOpen = useSkeletonWindowOpen();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [asked, setAsked] = useState<boolean | null>(null); // null = todavía no lo leímos

  const { data } = useQuery({
    queryKey: SNAPSHOT_KEY,
    queryFn: fetchSnapshot,
    enabled: authed,
  });

  const items = data?.items;
  const signature = useRef<string>("");

  useEffect(() => {
    void SecureStore.getItemAsync(ASKED_KEY)
      .then((v) => setAsked(v === "1"))
      .catch(() => setAsked(false));
  }, []);

  // Reprograma cuando cambian los items (crear, editar hora, archivar) — y TAMBIÉN
  // cuando cambia el permiso de alarma exacta.
  //
  // Ese segundo caso es fácil de pasar por alto y rompe en los dos sentidos:
  //  · lo CONCEDE  → lo ya agendado quedó como alarma inexacta; hay que rehacerlo
  //                  para que pase a exacta, si no el permiso no sirve de nada.
  //  · lo REVOCA   → Android CANCELA las alarmas exactas pendientes; sin reprogramar,
  //                  esos recordatorios no llegan nunca más.
  // Por eso `granted` va en las dependencias y resetea la firma: si no, el guardián
  // de "no cambió nada" saltearía la reprogramación justo cuando más hace falta.
  useEffect(() => {
    if (!authed) {
      void cancelAllReminders();
      signature.current = "";
      return;
    }
    if (!items) return;

    // Solo lo que afecta a un recordatorio: reprogramar en cada refetch del snapshot
    // (cada palomeo lo invalida) sería tirar y rehacer sin motivo. Incluye startTime
    // (va en el cuerpo) e isHabit (decide el destino del toque).
    // `granted` entra en la firma para forzar la reprogramación al cambiar el permiso.
    const next =
      `exact:${granted};` +
      items
        .filter((it) => !it.archived && !it.frozen && it.reminderTime)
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
      // El usuario acaba de conceder el permiso de notificaciones (o ya lo tenía):
      // aprovechamos para registrar el token de push del gecko. Es idempotente.
      void syncPushToken();
    })();
  }, [authed, items, granted]);

  // El pedido del permiso de alarma exacta: al aparecer el PRIMER recordatorio.
  //
  // Se dispara acá, y no al guardar el formulario, por una razón: acá sabemos que el
  // recordatorio EXISTE de verdad (viene del snapshot). Pedirlo desde el formulario
  // implicaría pedírselo también a quien guarda y el guardado falla.
  useEffect(() => {
    if (!supported || granted) return; // iOS, o ya concedido: no hay nada que pedir
    if (!authed || asked !== false || skeletonOpen) return;
    const tieneRecordatorios = !!items?.some(
      (it) => !it.archived && !it.frozen && it.reminderTime,
    );
    if (tieneRecordatorios) setSheetOpen(true);
  }, [supported, granted, authed, asked, skeletonOpen, items]);

  const cerrarSheet = () => {
    setSheetOpen(false);
    setAsked(true);
    void SecureStore.setItemAsync(ASKED_KEY, "1").catch(() => {});
  };

  // Toque en la notificación: abre el hábito o la lista de rutinas.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        itemId?: string;
        isHabit?: boolean;
        type?: string;
        classId?: string;
      };
      // Aviso de una clase del gimnasio: abre esa clase (Oscar, 17 oct).
      if (data?.type === "gym-class" && typeof data.classId === "string") router.push(`/clase/${data.classId}` as never);
      else if (data?.isHabit && data.itemId) router.push(`/habito/${data.itemId}`);
      else router.push("/");
    });
    return () => sub.remove();
  }, [router]);

  return <ExactAlarmSheet visible={sheetOpen} onClose={cerrarSheet} />;
}

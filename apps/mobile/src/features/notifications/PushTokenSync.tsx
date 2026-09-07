import { useEffect } from "react";
import { AppState } from "react-native";
import * as Notifications from "expo-notifications";
import { useAuth } from "../../auth/AuthContext";
import { markNotificationOpened } from "./api";
import { syncPushToken } from "./pushToken";

// Un push del gecko lleva `data.eventId`. Tocarlo tiene que marcar el evento como
// abierto en el backend: si no, el feed in-app lo vuelve a mostrar como toast al
// abrir la app (el usuario ve la MISMA notificación dos veces — push + toast).
// La navegación la maneja el listener de RemindersSync (cae a "/" para todo lo
// que no sea un recordatorio de hábito), así que acá solo marcamos.
function eventIdOf(response: Notifications.NotificationResponse): string | null {
  const data = response.notification.request.content.data as { eventId?: unknown };
  return typeof data?.eventId === "string" ? data.eventId : null;
}

/**
 * Registra el token de push del dispositivo cuando hay sesión y el permiso de
 * notificaciones ya está concedido.
 *
 * NO pide permisos: acá solo aprovechamos el permiso que el usuario ya dio (al
 * poner su primer recordatorio, o desde el switch de Ajustes). Pedirlo en frío al
 * arrancar es exactamente lo que hace que la gente toque "No permitir".
 *
 * Reintenta al volver del segundo plano porque el permiso se puede conceder
 * DESDE AFUERA (Ajustes del sistema), y ahí la app no se entera de otra forma.
 */
export function PushTokenSync() {
  const { status } = useAuth();
  const authed = status === "authed";

  useEffect(() => {
    if (!authed) return;
    void syncPushToken();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncPushToken();
    });
    return () => sub.remove();
  }, [authed]);

  // Tap en un push del gecko → marcar abierto. Cubre tanto la app abierta como el
  // arranque en frío (getLastNotificationResponseAsync).
  useEffect(() => {
    if (!authed) return;
    let done = false;
    void Notifications.getLastNotificationResponseAsync().then((r) => {
      const id = r && eventIdOf(r);
      if (id && !done) void markNotificationOpened(id);
    });
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const id = eventIdOf(r);
      if (id) void markNotificationOpened(id);
    });
    return () => {
      done = true;
      sub.remove();
    };
  }, [authed]);

  return null;
}

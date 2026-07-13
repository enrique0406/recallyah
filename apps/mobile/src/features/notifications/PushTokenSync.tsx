import { useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import { syncPushToken } from "./pushToken";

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

  return null;
}

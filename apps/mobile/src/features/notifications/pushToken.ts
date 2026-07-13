import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { api } from "../../lib/api";

// Push nativo del gecko. El backend ya tenía el cron y el ExpoPushService, pero
// `push_tokens` estaba VACÍA: nadie registraba el token, así que cada push se
// mandaba al vacío. Esto cierra ese circuito.
//
// Los recordatorios de evento NO pasan por acá: son notificaciones LOCALES
// (ver features/reminders/local.ts). Esto es solo para lo que decide el servidor.

const TOKEN_KEY = "recallyah:push-token";

// El projectId de EAS es OBLIGATORIO para pedir un token de Expo. Lo escribe
// `npx eas init` en app.json (extra.eas.projectId). Si no está, no reventamos la
// app: no hay push, y listo — el resto (recordatorios locales, toasts del gecko)
// funciona igual.
function projectId(): string | null {
  const extra = Constants.expoConfig?.extra as
    | { eas?: { projectId?: string } }
    | undefined;
  return extra?.eas?.projectId ?? null;
}

function platform(): "ios" | "android" {
  return Platform.OS === "ios" ? "ios" : "android";
}

/**
 * Registra el token de push de ESTE dispositivo, si el usuario ya concedió el
 * permiso de notificaciones. NO pide el permiso: eso se hace con contexto (al
 * poner el primer recordatorio, o desde el switch de Ajustes). Sin permiso, esto
 * es un no-op silencioso.
 *
 * Idempotente: el backend hace upsert por token, y acá además evitamos el POST
 * si el token no cambió desde la última vez.
 */
export async function syncPushToken(): Promise<string | null> {
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return null;

  const id = projectId();
  if (!id) {
    console.warn("[push] falta extra.eas.projectId (corré `npx eas init`): sin push nativo");
    return null;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    const saved = await SecureStore.getItemAsync(TOKEN_KEY);
    if (saved === token) return token; // ya registrado, no gastamos un request

    await api.registerPushToken(token, platform());
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return token;
  } catch (err) {
    // Emulador sin Google Play, sin red, credenciales de FCM/APNs sin configurar…
    // Nada de esto justifica romperle la sesión al usuario.
    console.warn("[push] no se pudo registrar el token", err);
    return null;
  }
}

/**
 * Pide el permiso de notificaciones y, si lo conceden, registra el token.
 * Devuelve si quedó activo. Esta es la vía "con contexto": la llama el switch de
 * Ajustes, nunca el arranque de la app.
 */
export async function enablePush(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted) {
    if (!current.canAskAgain) return false; // lo denegó para siempre: hay que ir a Ajustes del SO
    const asked = await Notifications.requestPermissionsAsync();
    if (!asked.granted) return false;
  }
  return (await syncPushToken()) !== null;
}

/**
 * Da de baja el token de este dispositivo. Se llama al cerrar sesión y al apagar
 * los avisos: si no, el backend le seguiría mandando los push del gecko de la
 * cuenta anterior a este teléfono.
 *
 * Ojo con el ORDEN: hay que llamarlo ANTES del logout, porque el DELETE necesita
 * el JWT que el logout borra.
 */
export async function unregisterPushToken(): Promise<void> {
  const saved = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!saved) return;
  try {
    await api.deletePushToken(saved);
  } catch {
    // Si el DELETE falla (sin red, sesión ya caída), igual olvidamos el token
    // local: el backend lo va a limpiar solo cuando Expo le diga
    // `DeviceNotRegistered`, o cuando el dispositivo lo vuelva a registrar.
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

/** ¿Este dispositivo tiene un token registrado? (lo que refleja el switch). */
export async function hasPushToken(): Promise<boolean> {
  return (await SecureStore.getItemAsync(TOKEN_KEY)) !== null;
}

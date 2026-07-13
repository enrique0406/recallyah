import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";

interface ExactAlarmNative {
  canScheduleExactAlarms(): boolean;
  openSettings(): Promise<boolean>;
}

// `requireOptionalNativeModule` y no `requireNativeModule`: si la app corre sobre un
// dev client VIEJO (uno compilado antes de que este módulo existiera), el nativo no
// está y la versión estricta CRASHEA al importar. Así, en cambio, degrada.
const native = requireOptionalNativeModule<ExactAlarmNative>("ExactAlarm");

/**
 * ¿Puede la app programar alarmas EXACTAS ahora mismo?
 *
 * Importa porque expo-notifications, si no puede, programa la alarma INEXACTA — que
 * el sistema difiere para ahorrar batería (en ColorOS lo vimos correrse ~3 días). El
 * recordatorio "de las 7:00" llegaría cuando al teléfono le venga bien.
 *
 * En iOS no existe este permiso (las notificaciones locales son exactas siempre), así
 * que devuelve true. Y también devuelve true si el nativo no está: es el
 * comportamiento seguro — asumimos que sí y no molestamos al usuario con una pantalla
 * de permiso que no lleva a ningún lado.
 */
export function canScheduleExactAlarms(): boolean {
  if (Platform.OS !== "android") return true;
  if (!native) return true;
  return native.canScheduleExactAlarms();
}

/** Abre la pantalla del sistema donde se concede ("Alarmas y recordatorios").
 *  Android no permite pedirlo con un diálogo in-app. */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (Platform.OS !== "android" || !native) return false;
  return native.openSettings();
}

/** ¿Es una plataforma donde este permiso siquiera existe? (Android 12+). Si es
 *  false, no tiene sentido mostrar nada al respecto. */
export const exactAlarmSupported = Platform.OS === "android" && !!native;

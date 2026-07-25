import * as Haptics from "expo-haptics";

// Háptica ligera de "tap" (espeja frontend/src/data/haptics.ts). Guardada: si el
// módulo nativo no está, no vibra pero no crashea.
export function tapHaptic() {
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {
    // sin háptica si el nativo no está disponible
  }
}

// Háptica de "logro" para cuando se completa un hábito/rutina: el golpe de
// éxito acompaña al confeti. Guardada igual que tapHaptic.
export function successHaptic() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } catch {
    // sin háptica si el nativo no está disponible
  }
}

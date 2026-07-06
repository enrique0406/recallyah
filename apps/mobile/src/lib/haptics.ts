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

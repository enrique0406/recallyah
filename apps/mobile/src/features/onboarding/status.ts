import type { AuthUser } from "@recallyah/schemas";

// Sin perfil (null o ausente) hay que mostrar el cuestionario. El backend de
// producción todavía no manda el campo: si lo tratamos como “ya listo”, TestFlight
// nunca ve el flujo. Si el usuario ya lo completó en este teléfono, AuthContext
// hidrata el perfil desde SecureStore y acá no entra.
export function needsOnboarding(user: AuthUser | null): boolean {
  if (!user) return false;
  if (user.onboardingCompletado === true) return false;
  if (user.onboardingProfile) return false;
  return true;
}

export type Step6Copy = "loading" | "existing" | "new";

// Mientras /data no llega, no asumir lista vacía: si no, una cuenta vieja
// ve un frame de “primeros hábitos” y después salta a “sumá si querés”.
export function step6Copy(snapshotReady: boolean, activeCount: number): Step6Copy {
  if (!snapshotReady) return "loading";
  return activeCount > 0 ? "existing" : "new";
}

export function sameHabitText(a: string, b: string): boolean {
  return a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");
}

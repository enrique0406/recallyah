import type { AuthUser } from "@recallyah/schemas";

// Backend viejo (campos ausentes): no bloquear. Backend nuevo con perfil null:
// hay que mostrar el cuestionario — también cuentas que ya tenían hábitos.
export function needsOnboarding(user: AuthUser | null): boolean {
  if (!user) return false;
  if (user.onboardingCompletado === true) return false;
  if (user.onboardingProfile) return false;
  if (user.onboardingProfile === null) return true;
  if (user.onboardingCompletado === false) return true;
  return false;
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

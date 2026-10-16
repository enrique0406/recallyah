// Copia de recallyah-mono/apps/mobile/src/features/onboarding (misma lógica en la app y la web).
import type { AuthUser } from "@/data/auth";

// El cuestionario es por cuenta. Sin perfil en el usuario (null o ausente)
// hay que mostrarlo. Completarlo exige que el servidor lo haya guardado.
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

import type { AuthUser } from "@recallyah/schemas";

// Backend viejo (campos ausentes): no bloquear. Backend nuevo con perfil null:
// hay que mostrar el cuestionario.
export function needsOnboarding(user: AuthUser | null): boolean {
  if (!user) return false;
  if (user.onboardingCompletado === true) return false;
  if (user.onboardingProfile) return false;
  if (user.onboardingProfile === null) return true;
  if (user.onboardingCompletado === false) return true;
  return false;
}

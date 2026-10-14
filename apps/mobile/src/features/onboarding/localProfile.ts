import * as SecureStore from "expo-secure-store";
import type { AuthUser, OnboardingProfile } from "@recallyah/schemas";
import { api } from "../../lib/api";

const keyOf = (userId: string) => `recallyah.onboarding-profile.${userId}`;

export async function readLocalOnboarding(
  userId: string,
): Promise<OnboardingProfile | null> {
  try {
    const raw = await SecureStore.getItemAsync(keyOf(userId));
    if (!raw) return null;
    return JSON.parse(raw) as OnboardingProfile;
  } catch {
    return null;
  }
}

export async function writeLocalOnboarding(
  userId: string,
  profile: OnboardingProfile,
): Promise<void> {
  try {
    await SecureStore.setItemAsync(keyOf(userId), JSON.stringify(profile));
  } catch {
    // Cache local opcional: la fuente de verdad es la cuenta en el servidor.
  }
}

/**
 * El cuestionario es de la CUENTA, no del teléfono.
 * Si /auth/me trae el perfil, listo. Si el server dice null y este teléfono
 * todavía tiene una copia local (el fallback viejo), se sube una vez.
 */
export async function hydrateOnboarding(user: AuthUser): Promise<AuthUser> {
  if (user.onboardingProfile) {
    await writeLocalOnboarding(user.id, user.onboardingProfile);
    return { ...user, onboardingCompletado: true };
  }
  if (user.onboardingCompletado === true) return user;

  const local = await readLocalOnboarding(user.id);
  if (!local) return user;

  try {
    const updated = await api.updateProfile({ onboardingProfile: local });
    if (updated.onboardingProfile) {
      await writeLocalOnboarding(user.id, updated.onboardingProfile);
      return { ...updated, onboardingCompletado: true };
    }
  } catch {
    // Sin columna / sin red: no fingimos que la cuenta ya está lista.
  }

  return user;
}

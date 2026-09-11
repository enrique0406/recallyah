import * as SecureStore from "expo-secure-store";
import type { AuthUser, OnboardingProfile } from "@recallyah/schemas";

const keyOf = (userId: string) => `recallyah.onboarding-profile.${userId}`;

/** Si la API de producción todavía no guarda el perfil, lo dejamos en el teléfono. */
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
    // Sin llavero igual se puede seguir: el user en memoria ya trae el perfil.
  }
}

export async function hydrateOnboarding(user: AuthUser): Promise<AuthUser> {
  if (user.onboardingProfile || user.onboardingCompletado === true) return user;
  const local = await readLocalOnboarding(user.id);
  if (!local) return user;
  return { ...user, onboardingProfile: local, onboardingCompletado: true };
}

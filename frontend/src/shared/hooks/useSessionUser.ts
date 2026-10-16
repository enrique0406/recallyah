import { useSyncExternalStore } from 'react';
import { getUser, subscribeUser, type AuthUser } from '@/data/auth';

// Usuario de la sesión, reactivo: se redibuja cuando cambia (nombre, consentimiento…).
export function useSessionUser(): AuthUser | null {
  return useSyncExternalStore(subscribeUser, getUser, getUser);
}

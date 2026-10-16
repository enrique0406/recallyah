import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateProfile } from '@/data/auth';
import { useSessionUser } from '@/shared/hooks/useSessionUser';
import { notifyError } from '@/shared/ui/toast';
import {
  goalProgress,
  goalToastKey,
  LLEGADA_MENSAJES,
  pickStableIndex,
  weekMessageIndex,
  type CicloDias,
} from './progress';

// Gemelo de useOnboardingGoalCard de la app: tarjeta semanal rumbo a la fecha del
// ciclo, arriba de la lista de Rutinas. Se ve una vez por semana (y una al llegar);
// al llegar, pide la próxima fecha y reinicia la barra. El "ya visto" va en
// localStorage (en la app, SecureStore), por usuario.
const SEEN_PREFIX = 'recallyah:onboarding-goal-week.';
export const GOAL_CARD_EXIT_MS = 400;

type Profile = { completadoEn: string; cicloInicio?: string; cicloDias?: number } & Record<string, unknown>;

function readSeen(key: string | null): string | null {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function useOnboardingGoalCard() {
  const user = useSessionUser();
  const { t } = useTranslation();

  const profile = (user?.onboardingProfile ?? null) as Profile | null;
  const progress = profile ? goalProgress(profile) : null;
  const toastKey = progress ? goalToastKey(progress) : null;
  const storageKey = user ? `${SEEN_PREFIX}${user.id}` : null;

  // Lo visto se lee de localStorage en cada render (es barato y así sigue al
  // cambio de usuario o de semana sin efectos); `dismissedKey` lo refleja al
  // instante aunque el storage falle.
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const seenKey = dismissedKey ?? readSeen(storageKey);

  const seen = !!toastKey && seenKey === toastKey;
  const canShow = !!user && !!progress && !!toastKey;
  // Al llegar y después de cerrar la tarjeta de llegada: pedir la próxima fecha.
  const askNext = canShow && !!progress?.arrived && seen && !leaving;
  const visible = canShow && (!seen || leaving) && !askNext;

  const dismiss = () => {
    if (!toastKey || leaving) return;
    setLeaving(true);
    try {
      if (storageKey) localStorage.setItem(storageKey, toastKey);
    } catch {
      // sin storage: igual se cierra en esta sesión
    }
    window.setTimeout(() => {
      setDismissedKey(toastKey);
      setLeaving(false);
    }, GOAL_CARD_EXIT_MS);
  };

  const pickNext = async (days: CicloDias) => {
    if (!profile || picking) return;
    setPicking(true);
    try {
      await updateProfile({
        onboardingProfile: { ...profile, cicloInicio: new Date().toISOString(), cicloDias: days },
      });
    } catch {
      notifyError(t('onboarding.progresoMeta.proxima.error'));
    } finally {
      setPicking(false);
    }
  };

  const line = progress?.arrived
    ? t(`onboarding.progresoMeta.llegadas.${pickStableIndex(user?.id ?? '0', LLEGADA_MENSAJES)}`)
    : t(`onboarding.progresoMeta.semanas.${weekMessageIndex(progress?.weeksDone ?? 1, progress?.weeksTotal ?? 13)}`);

  return { visible, progress, line, leaving, dismiss, askNext, pickNext, picking };
}

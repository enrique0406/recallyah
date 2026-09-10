import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import {
  goalProgress,
  goalToastKey,
  LLEGADA_MENSAJES,
  META_DIAS,
  META_SEMANAS,
  pickStableIndex,
  weekMessageIndex,
  type GoalProgress,
} from "./progress";

const SEEN_PREFIX = "recallyah.onboarding-goal-week.";
export const GOAL_CARD_EXIT_MS = 400;

// Vista previa (solo desarrollo). La tarjeta real espera a que cierre una
// semana. Para verla en Home mientras se ajusta el diseño:
//   EXPO_PUBLIC_PREVIEW_GOAL=1 pnpm start
const PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_PREVIEW_GOAL === "1";

const PREVIEW_PROGRESS: GoalProgress = {
  daysDone: 14,
  daysTotal: META_DIAS,
  weeksDone: 2,
  weeksTotal: META_SEMANAS,
  ratio: 14 / META_DIAS,
  arrived: false,
};

/**
 * Tarjeta semanal rumbo a 3 meses. Vive en Home (Rutinas): aparece al cerrar
 * cada semana y se va con tap/swipe. No es push ni aviso del SO.
 */
export function useOnboardingGoalCard(ready: boolean) {
  const { user, status } = useAuth();
  const { t: tr } = useTranslation();

  const profile = user?.onboardingProfile;
  const liveProgress = profile?.completadoEn ? goalProgress(profile.completadoEn) : null;
  const progress = PREVIEW ? PREVIEW_PROGRESS : liveProgress;
  const toastKey = PREVIEW ? "preview" : progress ? goalToastKey(progress) : null;

  const [seenKey, setSeenKey] = useState<string | null>(null);
  const [read, setRead] = useState(PREVIEW);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const storageKey = user ? `${SEEN_PREFIX}${user.id}` : null;
  const canShow = ready && status === "authed" && !!user && !!progress && !!toastKey;

  useEffect(() => {
    if (PREVIEW || !storageKey) {
      setRead(PREVIEW);
      setSeenKey(null);
      if (!storageKey) setOpen(false);
      return;
    }
    let live = true;
    setRead(false);
    void SecureStore.getItemAsync(storageKey)
      .then((v) => {
        if (live) setSeenKey(v);
      })
      .catch(() => {
        if (live) setSeenKey(null);
      })
      .finally(() => {
        if (live) setRead(true);
      });
    return () => {
      live = false;
    };
  }, [storageKey]);

  useEffect(() => {
    if (!canShow || !read) return;
    if (!PREVIEW && seenKey === toastKey) return;
    setOpen(true);
  }, [canShow, read, toastKey, seenKey]);

  const dismiss = () => {
    if (!toastKey || leaving) return;
    setLeaving(true);
    if (!PREVIEW && storageKey) {
      void SecureStore.setItemAsync(storageKey, toastKey).catch(() => {});
      setSeenKey(toastKey);
    }
    setTimeout(() => {
      setOpen(false);
      setLeaving(false);
    }, GOAL_CARD_EXIT_MS);
  };

  const visible = canShow && open && !!progress;
  const line = progress?.arrived
    ? tr(`onboarding.progresoMeta.llegadas.${pickStableIndex(user?.id ?? "0", LLEGADA_MENSAJES)}`)
    : tr(`onboarding.progresoMeta.semanas.${weekMessageIndex(progress?.weeksDone ?? 1)}`);

  return { visible, progress, line, leaving, dismiss };
}

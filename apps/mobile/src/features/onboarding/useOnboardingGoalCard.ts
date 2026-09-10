import { useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useTranslation } from "react-i18next";
import type { CicloDias } from "./progress";
import { useAuth } from "../../auth/AuthContext";
import { api } from "../../lib/api";
import { dialogError } from "../../shell/dialog";
import {
  goalProgress,
  goalToastKey,
  LLEGADA_MENSAJES,
  META_DIAS,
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
  weeksTotal: 13,
  ratio: 14 / META_DIAS,
  arrived: false,
  cycleStart: "preview",
};

/**
 * Tarjeta semanal rumbo a la fecha del ciclo. Vive en Home (Rutinas).
 * Al llegar, pide la próxima fecha y reinicia la barra.
 */
export function useOnboardingGoalCard(ready: boolean) {
  const { user, status, setUser } = useAuth();
  const { t: tr } = useTranslation();

  const profile = user?.onboardingProfile;
  const liveProgress = profile ? goalProgress(profile) : null;
  const progress = PREVIEW ? PREVIEW_PROGRESS : liveProgress;
  const toastKey = PREVIEW ? "preview" : progress ? goalToastKey(progress) : null;

  const [seenKey, setSeenKey] = useState<string | null>(null);
  const [read, setRead] = useState(PREVIEW);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [picking, setPicking] = useState(false);

  const storageKey = user ? `${SEEN_PREFIX}${user.id}` : null;
  const canShow = ready && status === "authed" && !!user && !!progress && !!toastKey;
  const arrivalSeen = !!progress?.arrived && !!toastKey && seenKey === toastKey;
  const askNext = !PREVIEW && canShow && read && arrivalSeen && !open;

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
    if (!canShow || !read || arrivalSeen) return;
    if (!PREVIEW && seenKey === toastKey) return;
    setOpen(true);
  }, [canShow, read, toastKey, seenKey, arrivalSeen]);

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

  const pickNext = async (days: CicloDias) => {
    if (!profile || picking) return;
    setPicking(true);
    try {
      const updated = await api.updateProfile({
        onboardingProfile: {
          ...profile,
          cicloInicio: new Date().toISOString(),
          cicloDias: days,
        },
      });
      setUser(updated);
    } catch {
      dialogError(tr("common.ups"), tr("onboarding.progresoMeta.proxima.error"));
    } finally {
      setPicking(false);
    }
  };

  const visible = canShow && open && !!progress && !askNext;
  const line = progress?.arrived
    ? tr(`onboarding.progresoMeta.llegadas.${pickStableIndex(user?.id ?? "0", LLEGADA_MENSAJES)}`)
    : tr(
        `onboarding.progresoMeta.semanas.${weekMessageIndex(progress?.weeksDone ?? 1, progress?.weeksTotal ?? 13)}`,
      );

  return { visible, progress, line, leaving, dismiss, askNext, pickNext, picking };
}

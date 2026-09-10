import { useEffect, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/AuthContext";
import { useSkeletonWindowOpen } from "../boot/useSkeletonGate";
import { metaLocalizada } from "./labels";
import { OnboardingGoalToast } from "./OnboardingGoalToast";
import { goalProgress, goalToastKey } from "./progress";

const SEEN_PREFIX = "recallyah.onboarding-goal-week.";
const EXIT_MS = 400;

/**
 * Aviso in-app al cerrar cada semana del camino a 3 meses.
 * No es push ni notificación del SO: no suena, no pide permiso, no sale
 * si la app está cerrada. Solo una tarjeta al abrir, una vez por semana.
 */
export function OnboardingGoalLayer() {
  const { user, status } = useAuth();
  const { t: tr } = useTranslation();
  const skeletonOpen = useSkeletonWindowOpen();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const onOnboarding = segments[0] === "onboarding";
  const ready = status === "authed" && !skeletonOpen && !onOnboarding && !!user;

  const profile = user?.onboardingProfile;
  const progress = profile?.completadoEn ? goalProgress(profile.completadoEn) : null;
  const toastKey = progress ? goalToastKey(progress) : null;

  const [seenKey, setSeenKey] = useState<string | null>(null);
  const [read, setRead] = useState(false);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const storageKey = user ? `${SEEN_PREFIX}${user.id}` : null;

  useEffect(() => {
    if (!storageKey) {
      setRead(false);
      setSeenKey(null);
      setOpen(false);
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
    if (!ready || !read || !progress || !toastKey || !storageKey) return;
    if (seenKey === toastKey) return;
    setOpen(true);
  }, [ready, read, progress, toastKey, seenKey, storageKey]);

  const dismiss = () => {
    if (!toastKey || !storageKey || leaving) return;
    setLeaving(true);
    void SecureStore.setItemAsync(storageKey, toastKey).catch(() => {});
    setSeenKey(toastKey);
    setTimeout(() => {
      setOpen(false);
      setLeaving(false);
    }, EXIT_MS);
  };

  if (!ready || !open || !progress || !profile) return null;

  const meta = metaLocalizada(profile.categoria, profile.metaTresMeses, tr);
  const title = progress.arrived
    ? tr("onboarding.progresoMeta.llegadaTitulo")
    : tr("onboarding.progresoMeta.semanaTitulo", { n: progress.weeksDone });
  const body = progress.arrived
    ? tr("onboarding.progresoMeta.llegadaCuerpo")
    : tr("onboarding.progresoMeta.semanaCuerpo", { meta });

  const hostW = Math.min(420, width - 24);

  return (
    <View
      style={[styles.host, { top: insets.top + 12, width: hostW, left: (width - hostW) / 2 }]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      <OnboardingGoalToast
        progress={progress}
        title={title}
        body={body}
        leaving={leaving}
        onDismiss={dismiss}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    alignItems: "center",
    zIndex: 100002,
    elevation: 100002,
  },
});

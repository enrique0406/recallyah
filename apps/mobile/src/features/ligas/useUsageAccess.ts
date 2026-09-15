import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { dialogConfirm } from "../../shell/dialog";
import {
  hasUsageAccess,
  openUsageAccessSettings,
  usageStatsSupported,
} from "../../../modules/usage-stats";
import {
  hasScreenTimeAccess,
  requestScreenTimeAccess,
  screenTimeSupported,
} from "../../../modules/screen-time";
import { SCREEN_TIME_LIVE } from "./recoveredTime";

const PROMPT_KEY = "recallyah.ligas.usage-access-prompted";

async function alreadyPrompted(): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(PROMPT_KEY);
  return raw === "1";
}

async function markPrompted(): Promise<void> {
  await SecureStore.setItemAsync(PROMPT_KEY, "1");
}

function nativeSupported(): boolean {
  if (!SCREEN_TIME_LIVE) return false;
  return Platform.OS === "ios" ? screenTimeSupported : usageStatsSupported;
}

function nativeGranted(): boolean {
  return Platform.OS === "ios" ? hasScreenTimeAccess() : hasUsageAccess();
}

async function requestNativeAccess(): Promise<boolean> {
  if (Platform.OS === "ios") return requestScreenTimeAccess();
  if (hasUsageAccess()) return true;
  await openUsageAccessSettings();
  return hasUsageAccess();
}

/**
 * Permiso de medición: Usage Access en Android, Family Controls en iOS.
 * En Android no hay diálogo del sistema (hay que ir a Ajustes). En iOS Face ID
 * + el picker de apps que distraen.
 */
export function useUsageAccess(): {
  granted: boolean;
  supported: boolean;
  needsPermission: boolean;
  recheck: () => void;
  openSettings: () => Promise<boolean>;
} {
  const [granted, setGranted] = useState(() => nativeGranted());
  const recheck = useCallback(() => setGranted(nativeGranted()), []);

  useEffect(() => {
    if (!nativeSupported()) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") recheck();
    });
    return () => sub.remove();
  }, [recheck]);

  return {
    granted,
    supported: nativeSupported(),
    needsPermission: nativeSupported() && !granted,
    recheck,
    openSettings: requestNativeAccess,
  };
}

/** Primera vez en Ligas: explica por qué y pide el permiso. No vuelve a molestar. */
export function usePromptUsageAccess() {
  const { t: tr } = useTranslation();
  const usage = useUsageAccess();
  const asking = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!usage.needsPermission || asking.current) return;
      asking.current = true;
      void (async () => {
        if (await alreadyPrompted()) return;
        const ir = await dialogConfirm({
          title: tr("tabs.ligas.usoPantalla.titulo"),
          message: tr(
            Platform.OS === "ios"
              ? "tabs.ligas.usoPantalla.mensajeIOS"
              : "tabs.ligas.usoPantalla.mensaje",
          ),
          confirmText:
            Platform.OS === "ios"
              ? tr("tabs.ligas.usoPantalla.continuar")
              : tr("ajustes.dialogos.irAAjustes"),
          cancelText: tr("ajustes.dialogos.ahoraNo"),
        });
        await markPrompted();
        if (ir) await requestNativeAccess();
      })();
    }, [usage.needsPermission, tr]),
  );

  return usage;
}

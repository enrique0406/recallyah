import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { dialogConfirm } from "../../shell/dialog";
import {
  hasUsageAccess,
  openUsageAccessSettings,
  usageStatsSupported,
} from "../../../modules/usage-stats";
import { SCREEN_TIME_LIVE } from "./recoveredTime";

const PROMPT_KEY = "recallyah.ligas.usage-access-prompted";

async function alreadyPrompted(): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(PROMPT_KEY);
  return raw === "1";
}

async function markPrompted(): Promise<void> {
  await SecureStore.setItemAsync(PROMPT_KEY, "1");
}

/**
 * Permiso especial de Android (Usage Access). Igual que la alarma exacta: no hay
 * diálogo del sistema, hay que mandar a Ajustes y reconsultar al volver.
 */
export function useUsageAccess(): {
  granted: boolean;
  supported: boolean;
  needsPermission: boolean;
  recheck: () => void;
  openSettings: () => Promise<boolean>;
} {
  const [granted, setGranted] = useState(() => hasUsageAccess());
  const recheck = useCallback(() => setGranted(hasUsageAccess()), []);

  useEffect(() => {
    if (!SCREEN_TIME_LIVE || !usageStatsSupported) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") recheck();
    });
    return () => sub.remove();
  }, [recheck]);

  return {
    granted,
    supported: SCREEN_TIME_LIVE && usageStatsSupported,
    needsPermission: SCREEN_TIME_LIVE && usageStatsSupported && !granted,
    recheck,
    openSettings: openUsageAccessSettings,
  };
}

/** Primera vez en Ligas: explica por qué y abre Ajustes. No vuelve a molestar. */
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
          message: tr("tabs.ligas.usoPantalla.mensaje"),
          confirmText: tr("ajustes.dialogos.irAAjustes"),
          cancelText: tr("ajustes.dialogos.ahoraNo"),
        });
        await markPrompted();
        if (ir) await openUsageAccessSettings();
      })();
    }, [usage.needsPermission, tr]),
  );

  return usage;
}

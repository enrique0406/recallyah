import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LIGA_STATUS_KEY, syncRecoveredTime } from "./api";
import {
  commitAndroidRecoveredTimeSync,
  commitIosRecoveredTimeSync,
  readRecoveredDeltaSeconds,
} from "./recoveredTime";

export function useSyncRecoveredTime() {
  const qc = useQueryClient();
  const mutation = useMutation({
    // Android: delta real de UsageStats (0 si no hay permiso).
    // iOS: Screen Time (0 si no hay Family Controls + apps elegidas).
    mutationFn: async () => {
      const delta = await readRecoveredDeltaSeconds();
      const result = await syncRecoveredTime(delta);
      // lastUsageSyncMs solo después de 200. Si el POST falla, el hueco se reintenta.
      await commitIosRecoveredTimeSync();
      await commitAndroidRecoveredTimeSync();
      return result;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: LIGA_STATUS_KEY });
    },
  });

  return {
    sync: mutation.mutate,
    isPending: mutation.isPending,
  };
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LIGA_STATUS_KEY, syncRecoveredTime } from "./api";
import { readRecoveredDeltaSeconds } from "./recoveredTime";

export function useSyncRecoveredTime() {
  const qc = useQueryClient();
  const mutation = useMutation({
    // Android: delta real de UsageStats (0 si no hay permiso).
    // iOS: Screen Time (0 si no hay Family Controls + apps elegidas).
    mutationFn: async () => {
      const delta = await readRecoveredDeltaSeconds();
      return syncRecoveredTime(delta);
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

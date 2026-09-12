import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LIGA_STATUS_KEY, syncRecoveredTime } from "./api";
import { readRecoveredDeltaSeconds } from "./recoveredTime";

export function useSyncRecoveredTime() {
  const qc = useQueryClient();
  const mutation = useMutation({
    // El delta sale del provider de tiempo recuperado (hoy placeholder; mañana
    // Screen Time / UsageStats sin tocar este hook).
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

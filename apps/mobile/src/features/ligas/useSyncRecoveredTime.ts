import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LIGA_STATUS_KEY, PLACEHOLDER_SECONDS_DELTA, syncRecoveredTime } from "./api";

export function useSyncRecoveredTime() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => syncRecoveredTime(PLACEHOLDER_SECONDS_DELTA),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: LIGA_STATUS_KEY });
    },
  });

  return {
    sync: mutation.mutate,
    isPending: mutation.isPending,
  };
}

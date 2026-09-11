import { useMutation, useQueryClient } from "@tanstack/react-query";
import { joinPrivateLeague, LIGA_STATUS_KEY } from "./api";

export function useUnirseLigaPrivada() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (inviteCode: string) => joinPrivateLeague(inviteCode),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: LIGA_STATUS_KEY });
    },
  });

  return {
    unirse: (inviteCode: string) => mutation.mutateAsync(inviteCode),
    isPending: mutation.isPending,
  };
}

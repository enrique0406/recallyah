import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createPrivateLeague, LIGA_STATUS_KEY } from "./api";

export function useCrearLigaPrivada() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (name: string) => createPrivateLeague(name),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: LIGA_STATUS_KEY });
    },
  });

  return {
    crear: (name: string) => mutation.mutateAsync(name),
    isPending: mutation.isPending,
  };
}

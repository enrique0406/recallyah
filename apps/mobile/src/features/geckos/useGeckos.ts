import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { GeckoType } from "@recallyah/schemas";
import { useAuth } from "../../auth/AuthContext";
import { COINS_KEY, type CoinsState } from "../coins/api";
import {
  GECKOS_KEY,
  EMPTY_GECKOS,
  buyGecko,
  fetchGeckos,
  type GeckosState,
} from "./api";

// Estado de los geckos comprados, sobre react-query (mismo patrón que useDivisas).
// Lo comparten la tienda (que los vende) y la zona de mascota (que los muestra
// desbloqueados). Comprar baja el saldo → se sincroniza COINS_KEY (el HUD).
export interface UseGeckos extends GeckosState {
  listo: boolean;
  comprando: boolean;
  /** Compra un gecko. Relanza ApiError (mensaje del backend) si falla. */
  comprar: (type: GeckoType, currency: "geckcoin" | "gcoin") => Promise<GeckosState>;
}

export function useGeckos(): UseGeckos {
  const qc = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: GECKOS_KEY,
    queryFn: fetchGeckos,
    enabled: !!user,
  });

  const comprarM = useMutation({
    mutationFn: ({ type, currency }: { type: GeckoType; currency: "geckcoin" | "gcoin" }) =>
      buyGecko(type, currency),
    onSuccess: (r) => {
      qc.setQueryData<GeckosState>(GECKOS_KEY, (curr) =>
        curr ? { ...curr, owned: r.owned, balances: r.balances } : r,
      );
      qc.setQueryData<CoinsState>(COINS_KEY, (curr) =>
        curr ? { ...curr, balances: r.balances } : curr,
      );
    },
    // El servidor manda: ante cualquier fallo, resincronizar en vez de adivinar.
    onError: () => {
      void qc.invalidateQueries({ queryKey: GECKOS_KEY });
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    },
  });

  const state = query.data ?? EMPTY_GECKOS;

  return {
    ...state,
    listo: query.isSuccess,
    comprando: comprarM.isPending,
    comprar: (type, currency) => comprarM.mutateAsync({ type, currency }),
  };
}

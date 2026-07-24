import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { uuidv4 } from "../../lib/uuid";
import { COINS_KEY, type CoinsState } from "../coins/api";
import {
  DIVISAS_KEY,
  EMPTY_DIVISAS,
  convertPack,
  fetchDivisas,
  type ConvertResult,
  type DivisasState,
} from "./api";

// Estado de divisas, sobre react-query (mismo patrón que useStoreCatalog/useCoins).
// El saldo vive en varias caches (acá, COINS_KEY del HUD, y la tienda): cambiar
// mueve gcoin↓ y geckcoin↑, así que tras el cambio se sincronizan todas.
export interface UseDivisas extends DivisasState {
  listo: boolean;
  cambiando: boolean;
  /** Cambia gcoin por geckcoin. Relanza ApiError (mensaje del backend) si falla. */
  cambiar: (packId: string) => Promise<ConvertResult>;
}

export function useDivisas(): UseDivisas {
  const qc = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: DIVISAS_KEY,
    queryFn: fetchDivisas,
    enabled: !!user,
  });

  const cambiarM = useMutation({
    // Una clave de idempotencia por intento; el guard de "ocupado" en la UI evita
    // el doble toque, y esta clave cubre el reintento de red del MISMO intento.
    mutationFn: (packId: string) => convertPack(packId, uuidv4()),
    onSuccess: (r) => {
      qc.setQueryData<DivisasState>(DIVISAS_KEY, (curr) =>
        curr ? { ...curr, balances: r.balances } : curr,
      );
      qc.setQueryData<CoinsState>(COINS_KEY, (curr) =>
        curr ? { ...curr, balances: r.balances } : curr,
      );
    },
    // El servidor manda: ante cualquier fallo, resincronizar en vez de adivinar.
    onError: () => {
      void qc.invalidateQueries({ queryKey: DIVISAS_KEY });
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    },
  });

  const state = query.data ?? EMPTY_DIVISAS;

  return {
    ...state,
    listo: query.isSuccess,
    cambiando: cambiarM.isPending,
    cambiar: (packId: string) => cambiarM.mutateAsync(packId),
  };
}

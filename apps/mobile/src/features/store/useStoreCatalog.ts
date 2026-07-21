import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { COINS_KEY, type CoinsState } from "../coins/api";
import { EMPTY_STORE, STORE_KEY, buyItem, fetchStore, type StoreState } from "./api";

// Estado de la tienda, compartido (mismo patrón que useCoins: react-query, no un
// singleton a mano). Lo usan la pantalla de la tienda Y el picker de estilo, que
// necesita `ownedSkus` para saber qué paquetes mostrar desbloqueados.
//
// El saldo vive en DOS caches (acá y en COINS_KEY del HUD): comprar baja
// geckcoin, así que tras una compra se sincroniza el saldo del HUD — si no,
// seguiría mostrando el viejo hasta el próximo fetch.
export interface UseStoreCatalog extends StoreState {
  listo: boolean;
  comprando: boolean;
  /** Compra un sku. Relanza ApiError (con el mensaje del backend) si falla. */
  comprar: (sku: string) => Promise<StoreState>;
}

export function useStoreCatalog(): UseStoreCatalog {
  const qc = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: STORE_KEY,
    queryFn: fetchStore,
    enabled: !!user,
  });

  const comprarM = useMutation({
    mutationFn: buyItem,
    onSuccess: (s) => {
      qc.setQueryData<StoreState>(STORE_KEY, s);
      // Mantené el HUD de monedas al día con el saldo nuevo.
      qc.setQueryData<CoinsState>(COINS_KEY, (curr) =>
        curr ? { ...curr, balances: s.balances } : curr,
      );
    },
  });

  const state = query.data ?? EMPTY_STORE;

  return {
    ...state,
    listo: query.isSuccess,
    comprando: comprarM.isPending,
    comprar: (sku: string) => comprarM.mutateAsync(sku),
  };
}

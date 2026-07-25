import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { COINS_KEY, EMPTY_COINS, claimAdBonus, claimDaily, fetchCoins, type CoinsState } from "./api";

// Estado de las monedas.
//
// A DIFERENCIA DE LA WEB, esto va sobre react-query en vez de un singleton de
// módulo con suscriptores a mano. No es capricho: la versión de la web tiene dos
// fallas que el hook manual arrastra y que react-query resuelve de fábrica —
//   1. un GET fallido dejaba `cargado = false` y el HUD invisible PARA SIEMPRE,
//      porque nada reintentaba;
//   2. el estado vivía en variables de módulo que no se limpiaban al cerrar
//      sesión, así que el saldo del usuario anterior quedaba en pantalla.
// Acá el retry es el default del cliente (1) y el cache se tira en `signOut`.
//
// La deduplicación de peticiones que la web hace con `enVuelo` también es
// gratis: dos componentes con la misma queryKey comparten una sola llamada.

// SOLO DESARROLLO. Acredita monedas en el cache local para poder ver la
// animación de cobro sin gastar el día cerrado real. No toca el servidor: un
// refresco lo borra. Metro reemplaza `__DEV__` por false en release, así que el
// cuerpo no existe en la app publicada.
export function previewCredit(qc: QueryClient, cantidad: number): void {
  if (!__DEV__) return;
  qc.setQueryData<CoinsState>(COINS_KEY, (curr) => {
    const base = curr ?? EMPTY_COINS;
    return {
      ...base,
      balances: { ...base.balances, geckcoin: base.balances.geckcoin + cantidad },
    };
  });
}

export interface UseCoins extends CoinsState {
  /** Hay datos del servidor. Falso mientras carga y si falló. */
  listo: boolean;
  /** Un cobro está en vuelo: sirve para deshabilitar los botones. */
  ocupado: boolean;
  aceptar: () => void;
  duplicar: () => void;
  /**
   * Cobra el día y ENCIMA pide el ×2, en ese orden y esperando cada paso.
   *
   * El orden no es negociable: `POST /coins/ad-bonus` exige que el día ya esté
   * cobrado (`DoubleWithAdUseCase` lo verifica leyendo la DB), así que lanzar
   * los dos en paralelo hace que el segundo se caiga con 403.
   *
   * Devuelve `true` solo si las DOS partes entraron. Si el ×2 falla, el cobro
   * base ya quedó hecho — que es lo correcto: el usuario no pierde sus monedas
   * del día por un problema del bonus.
   */
  cobrarYDuplicar: () => Promise<boolean>;
}

export function useCoins(): UseCoins {
  const qc = useQueryClient();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: COINS_KEY,
    queryFn: fetchCoins,
    // Sin sesión no hay monedas que pedir (un GET sin token es un 401 seguro).
    enabled: !!user,
  });

  // Las tres rutas devuelven el estado completo, así que la respuesta del POST se
  // escribe directo al cache: no hace falta invalidar ni volver a pedir.
  const escribir = useCallback(
    (s: CoinsState) => {
      qc.setQueryData<CoinsState>(COINS_KEY, s);
    },
    [qc],
  );

  const aceptarM = useMutation({
    mutationFn: claimDaily,
    onSuccess: escribir,
    // El servidor manda: ante cualquier fallo, resincronizar en vez de adivinar.
    // Puede haber cobrado y haberse caído la respuesta — el libro mayor es
    // idempotente, así que releer es siempre seguro.
    onError: () => {
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    },
  });

  const duplicarM = useMutation({
    mutationFn: claimAdBonus,
    onSuccess: escribir,
    onError: () => {
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    },
  });

  const state = query.data ?? EMPTY_COINS;

  const cobrarYDuplicar = async (): Promise<boolean> => {
    try {
      // `mutateAsync` y no `mutate`: hace falta ESPERAR que el cobro esté
      // asentado antes de pedir el bonus (ver el doc de la interfaz).
      await aceptarM.mutateAsync();
    } catch {
      return false; // ni siquiera cobró: no tiene sentido intentar el ×2
    }
    try {
      await duplicarM.mutateAsync();
      return true;
    } catch {
      return false;
    }
  };

  return {
    ...state,
    listo: query.isSuccess,
    ocupado: aceptarM.isPending || duplicarM.isPending,
    aceptar: () => aceptarM.mutate(),
    duplicar: () => duplicarM.mutate(),
    cobrarYDuplicar,
  };
}

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  getAdStatus,
  preloadRewardedAd,
  showRewardedAd,
  subscribeAdStatus,
  type RewardedResult,
  type ShowRewardedOptions,
} from "./AdService";
import type { AdReward } from "./sdk";

export interface UseRewardedAds {
  /** Hay anuncios posibles en este dispositivo (módulo nativo + consentimiento). */
  disponible: boolean;
  /** Ya hay uno cargado: tocar el botón lo muestra al instante. */
  listo: boolean;
  /** El botón está trabajando: cargando a pedido o con el anuncio en pantalla. */
  ocupado: boolean;
  /** Muestra el anuncio. Pensado para el `onPress` de un botón, nada más. */
  ver: (opciones?: ShowRewardedOptions) => Promise<RewardedResult>;
}

/**
 * Anuncios recompensados para la UI.
 *
 * `precargar: true` (el default) pide el anuncio al montar, así el botón está
 * listo cuando el usuario llega. El estado sale del servicio singleton, así que
 * dos pantallas montadas a la vez ven lo mismo.
 */
export function useRewardedAds({ precargar = true } = {}): UseRewardedAds {
  const status = useSyncExternalStore(subscribeAdStatus, getAdStatus, getAdStatus);
  // `showRewardedAd` es async y el status no distingue "esperando la carga que
  // disparó el botón" de "cargando en segundo plano": esto sí.
  const [enVuelo, setEnVuelo] = useState(false);

  useEffect(() => {
    if (precargar) preloadRewardedAd();
  }, [precargar]);

  const ver = useCallback(async (opciones?: ShowRewardedOptions) => {
    setEnVuelo(true);
    try {
      return await showRewardedAd(opciones);
    } finally {
      setEnVuelo(false);
    }
  }, []);

  return {
    disponible: status !== "unavailable",
    listo: status === "ready",
    ocupado: enVuelo || status === "showing",
    ver,
  };
}

export type { AdReward, RewardedResult };

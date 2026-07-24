import { useCallback, useEffect, useState } from 'react';
import {
  EMPTY_DIVISAS,
  convertPack,
  fetchDivisas,
  type ConvertResult,
  type DivisasState,
} from '@/data/divisas';
import { publishCoins } from '@/features/coins/useCoins';

// Estado de divisas para la tienda web (espejo del hook móvil `useDivisas`). Trae
// el catálogo de packs (recarga IAP + cambio) y expone `cambiar`. El saldo NO vive
// acá: se lee de useCoins (HUD); tras un cambio se le avisa el saldo nuevo con
// publishCoins para no refetchear.
export interface UseDivisas {
  iapPacks: DivisasState['iapPacks'];
  conversionPacks: DivisasState['conversionPacks'];
  listo: boolean;
  cambiando: boolean;
  /** Cambia gcoin por geckcoin. Relanza ApiError (mensaje del backend) si falla. */
  cambiar: (packId: string) => Promise<ConvertResult>;
}

// Clave de idempotencia por intento (cubre el reintento de red del MISMO intento).
function clientKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function useDivisas(): UseDivisas {
  const [state, setState] = useState<DivisasState>(EMPTY_DIVISAS);
  const [listo, setListo] = useState(false);
  const [cambiando, setCambiando] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetchDivisas()
      .then((d) => {
        if (!vivo) return;
        setState(d);
        setListo(true);
      })
      .catch(() => {
        // Silencioso: las divisas son secundarias, un cartel de error molesta.
      });
    return () => {
      vivo = false;
    };
  }, []);

  const cambiar = useCallback(async (packId: string) => {
    setCambiando(true);
    try {
      const r = await convertPack(packId, clientKey());
      publishCoins((prev) => ({ ...prev, balances: r.balances }));
      return r;
    } finally {
      setCambiando(false);
    }
  }, []);

  return {
    iapPacks: state.iapPacks,
    conversionPacks: state.conversionPacks,
    listo,
    cambiando,
    cambiar,
  };
}

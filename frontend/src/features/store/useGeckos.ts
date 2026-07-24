import { useCallback, useEffect, useState } from 'react';
import { EMPTY_GECKOS, buyGecko, fetchGeckos, type GeckosState } from '@/data/geckos';
import type { GeckoType } from '@/domain/types';
import { useStore } from '@/data/store';
import { publishCoins } from '@/features/coins/useCoins';

// Estado de los geckos COMPRADOS, compartido (mismo singleton que useStoreCatalog).
// Lo comparten la tienda (que los vende) y la zona de mascota de Hábitos, que
// necesita saber cuáles comprás para mostrarlos desbloqueados en la colección.
//
// El saldo baja al comprar: se le avisa a useCoins (el HUD) con el saldo nuevo.
let cache: GeckosState = EMPTY_GECKOS;
let cargado = false;
let enVuelo: Promise<void> | null = null;
const suscriptores = new Set<(s: GeckosState) => void>();

function publicar(s: GeckosState) {
  cache = s;
  cargado = true;
  suscriptores.forEach((fn) => fn(s));
  publishCoins((prev) => ({ ...prev, balances: s.balances }));
}

async function cargar(): Promise<void> {
  if (enVuelo) return enVuelo;
  enVuelo = fetchGeckos()
    .then(publicar)
    .catch(() => {
      // Silencioso: la oferta es secundaria; el próximo intento la trae.
    })
    .finally(() => {
      enVuelo = null;
    });
  return enVuelo;
}

/** Geckos comprados, para consumo síncrono fuera de React. */
export function ownedGeckosNow(): GeckoType[] {
  return cache.owned;
}

export interface UseGeckos extends GeckosState {
  listo: boolean;
  comprar: (type: GeckoType, currency: 'geckcoin' | 'gcoin') => Promise<void>;
}

export function useGeckos(): UseGeckos {
  const [state, setState] = useState<GeckosState>(cache);
  const hydrated = useStore((s) => s.hydrated);

  useEffect(() => {
    suscriptores.add(setState);
    if (hydrated && !cargado) void cargar();
    return () => {
      suscriptores.delete(setState);
    };
  }, [hydrated]);

  // Comprar RELANZA la excepción para que el llamador distinga el `code`
  // ('insufficient' / 'already-owned'). El estado se publica solo si salió bien.
  const comprar = useCallback(async (type: GeckoType, currency: 'geckcoin' | 'gcoin') => {
    publicar(await buyGecko(type, currency));
  }, []);

  return { ...state, listo: cargado, comprar };
}

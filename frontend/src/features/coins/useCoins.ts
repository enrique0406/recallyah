import { useCallback, useEffect, useState } from 'react';
import { EMPTY_COINS, claimAdBonus, claimDaily, fetchCoins, type CoinsState } from '@/data/coins';
import { useStore } from '@/data/store';

// Estado de las monedas, compartido por toda la app.
//
// No vive en el store de Zustand a propósito: el store se hidrata del snapshot
// (/data), y las monedas son otro endpoint con otro ciclo de vida (cambian al
// cobrar, no al palomear). Meterlas ahí obligaría a recargar el snapshot entero
// cada vez que el saldo se mueve.
//
// El módulo mantiene UNA sola copia y avisa a todos los suscriptores, para que la
// píldora del shell y la tarjeta del día no hagan dos peticiones ni se desincronicen.
let cache: CoinsState = EMPTY_COINS;
let cargado = false;
let enVuelo: Promise<void> | null = null;
const suscriptores = new Set<(s: CoinsState) => void>();

function publicar(s: CoinsState) {
  cache = s;
  cargado = true;
  suscriptores.forEach((fn) => fn(s));
}

async function cargar(): Promise<void> {
  // Si ya hay una petición en curso, engancharse a esa en vez de disparar otra.
  if (enVuelo) return enVuelo;
  enVuelo = fetchCoins()
    .then(publicar)
    .catch(() => {
      // Silencioso: quedarse sin monedas visibles es molesto, pero un cartel de
      // error por algo secundario lo es más. El próximo intento las traerá.
    })
    .finally(() => {
      enVuelo = null;
    });
  return enVuelo;
}

export interface UseCoins extends CoinsState {
  listo: boolean;
  aceptar: () => Promise<void>;
  duplicar: () => Promise<void>;
  recargar: () => Promise<void>;
}

export function useCoins(): UseCoins {
  const [state, setState] = useState<CoinsState>(cache);
  // Solo tiene sentido pedir monedas con sesión abierta; el snapshot hidratado es
  // la señal más simple de que la hay.
  const hydrated = useStore((s) => s.hydrated);

  useEffect(() => {
    suscriptores.add(setState);
    if (hydrated && !cargado) void cargar();
    return () => {
      suscriptores.delete(setState);
    };
  }, [hydrated]);

  const aceptar = useCallback(async () => {
    try {
      publicar(await claimDaily());
    } catch {
      void cargar(); // el servidor manda: ante cualquier fallo, resincronizar
    }
  }, []);

  const duplicar = useCallback(async () => {
    try {
      publicar(await claimAdBonus());
    } catch {
      void cargar();
    }
  }, []);

  return { ...state, listo: cargado, aceptar, duplicar, recargar: cargar };
}

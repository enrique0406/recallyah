import { useCallback, useEffect, useState } from 'react';
import { EMPTY_STORE, buyItem, fetchStore, type StoreState } from '@/data/storeCatalog';
import { useStore } from '@/data/store';
import { publishCoins } from '@/features/coins/useCoins';

// Estado de la tienda, compartido por toda la app (mismo patrón singleton que
// useCoins). Lo comparten la pantalla de la tienda Y el picker de color, que
// necesita saber qué SKUs poseés para mostrar los colores desbloqueados.
//
// El saldo aparece en DOS estados que hay que mantener en sync: acá y en
// useCoins (el HUD). Comprar baja geckcoin, así que tras una compra se le avisa
// al store de monedas con el saldo nuevo (publishCoins) — si no, el HUD seguiría
// mostrando el saldo viejo hasta el próximo fetch.
let cache: StoreState = EMPTY_STORE;
let cargado = false;
let enVuelo: Promise<void> | null = null;
const suscriptores = new Set<(s: StoreState) => void>();

function publicar(s: StoreState) {
  cache = s;
  cargado = true;
  suscriptores.forEach((fn) => fn(s));
  // El HUD de monedas vive en otro store: mantené su saldo al día tras comprar.
  publishCoins((prev) => ({ ...prev, balances: s.balances }));
}

async function cargar(): Promise<void> {
  if (enVuelo) return enVuelo;
  enVuelo = fetchStore()
    .then(publicar)
    .catch(() => {
      // Silencioso: la tienda es secundaria, un cartel de error molesta más de lo
      // que ayuda. El próximo intento la trae.
    })
    .finally(() => {
      enVuelo = null;
    });
  return enVuelo;
}

/** SKUs poseídos, para consumo síncrono fuera de React (ej. validar un color). */
export function ownedSkusNow(): string[] {
  return cache.ownedSkus;
}

export interface UseStoreCatalog extends StoreState {
  listo: boolean;
  comprar: (sku: string) => Promise<void>;
  recargar: () => Promise<void>;
}

export function useStoreCatalog(): UseStoreCatalog {
  const [state, setState] = useState<StoreState>(cache);
  const hydrated = useStore((s) => s.hydrated);

  useEffect(() => {
    suscriptores.add(setState);
    if (hydrated && !cargado) void cargar();
    return () => {
      suscriptores.delete(setState);
    };
  }, [hydrated]);

  // Comprar RELANZA la excepción para que el llamador distinga el `code`
  // ('insufficient' / 'already-owned') y muestre el mensaje correcto. El estado
  // (saldo + inventario) se publica solo cuando la compra SÍ salió.
  const comprar = useCallback(async (sku: string) => {
    const nuevo = await buyItem(sku);
    publicar(nuevo);
  }, []);

  return { ...state, listo: cargado, comprar, recargar: cargar };
}

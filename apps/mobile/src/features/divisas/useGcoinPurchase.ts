import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { PurchasesPackage } from "react-native-purchases";
import i18n from "../../i18n/config";
import { dialogError, dialogExito, dialogInfo } from "../../shell/dialog";
import {
  GCOINS_OFFERING_ID,
  PRODUCT_IDS,
  findPackageByProductId,
  getOfferingSafe,
  purchasePackage,
} from "../revenuecat";
import { COINS_KEY } from "../coins/api";
import { DIVISAS_KEY, type IapGcoinPack } from "./api";

// Compra de packs de gcoin (IAP CONSUMIBLE) vía RevenueCat. Los packs salen del
// Offering `gcoins` (NO el `default`, que es la suscripción Pro); los productos
// de la tienda son `com.recallyah.gcoins.100 / .330 / .600`.
//
// El pack que llega del backend trae su MONTO de gcoin (100 / 330 / 600) — con
// eso resolvemos el productId de RevenueCat, sin depender del `id` interno ni
// del `productId` del catálogo del backend (que es otro string).
//
// ⚠️ Esta fase NO acredita monedas: el otorgamiento lo hace el backend cuando se
// conecte el webhook de RevenueCat. Acá solo se REALIZA y REGISTRA la compra en
// RevenueCat, y se re-sincronizan los saldos por si el backend ya acreditó.
const PRODUCT_BY_GCOIN: Record<number, string> = {
  100: PRODUCT_IDS.gcoins100,
  330: PRODUCT_IDS.gcoins330,
  600: PRODUCT_IDS.gcoins600,
};

export interface UseGcoinPurchase {
  /** Ya se miró el Offering `gcoins` (haya o no paquetes). */
  listo: boolean;
  comprando: boolean;
  /**
   * Compra el pack por RevenueCat. Sin paquete configurado en el Offering, avisa
   * "próximamente" en vez de fallar.
   */
  comprar: (pack: IapGcoinPack) => Promise<void>;
  /**
   * Precio LOCALIZADO del pack — `product.priceString` de RevenueCat (moneda e
   * impuestos de la tienda del usuario), o `null` si el producto todavía no
   * resolvió o no está en el Offering. NUNCA cae al `priceHint` del catálogo.
   */
  precioDe: (gcoin: number) => string | null;
}

export function useGcoinPurchase(): UseGcoinPurchase {
  const qc = useQueryClient();
  const [packages, setPackages] = useState<Record<string, PurchasesPackage>>({});
  const [listo, setListo] = useState(false);
  const [comprando, setComprando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const offering = await getOfferingSafe(GCOINS_OFFERING_ID);
      if (!vivo) return;
      const encontrados: Record<string, PurchasesPackage> = {};
      if (offering) {
        for (const productId of Object.values(PRODUCT_BY_GCOIN)) {
          const pkg = findPackageByProductId(offering, productId);
          if (pkg) encontrados[productId] = pkg;
        }
      }
      setPackages(encontrados);
      setListo(true);
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const precioDe = useCallback(
    (gcoin: number): string | null => {
      const productId = PRODUCT_BY_GCOIN[gcoin];
      return (productId && packages[productId]?.product.priceString) || null;
    },
    [packages],
  );

  const comprar = useCallback(
    async (pack: IapGcoinPack) => {
      if (comprando) return;
      const productId = PRODUCT_BY_GCOIN[pack.gcoin];
      const pkg = productId ? packages[productId] : undefined;
      if (!pkg) {
        void dialogInfo(
          i18n.t("store.proximamenteTitulo"),
          i18n.t("store.proximamenteMensaje", { que: i18n.t("store.laRecargaDeGcoin") }),
        );
        return;
      }
      setComprando(true);
      try {
        const r = await purchasePackage(pkg);
        if (r.cancelled) return;
        if (!r.ok) {
          void dialogError(i18n.t("common.ups"), i18n.t("store.geckoOffer.errorCompra"));
          return;
        }
        // Compra registrada en RevenueCat. Re-sincronizamos saldos por si el
        // backend ya acreditó (cuando el webhook esté conectado).
        void qc.invalidateQueries({ queryKey: DIVISAS_KEY });
        void qc.invalidateQueries({ queryKey: COINS_KEY });
        void dialogExito(
          i18n.t("store.gcoinIap.hechaTitulo"),
          i18n.t("store.gcoinIap.hechaMensaje"),
        );
      } finally {
        setComprando(false);
      }
    },
    [comprando, packages, qc],
  );

  return { listo, comprando, comprar, precioDe };
}

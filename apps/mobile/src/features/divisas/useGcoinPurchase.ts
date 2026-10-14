import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import type { CustomerInfo, PurchasesPackage } from "react-native-purchases";
import i18n from "../../i18n/config";
import { dialogError, dialogExito, dialogInfo } from "../../shell/dialog";
import { useAuth } from "../../auth/AuthContext";
import {
  GCOINS_OFFERING_ID,
  PRODUCT_IDS,
  findPackageByProductId,
  getOfferingSafe,
  purchasePackage,
} from "../revenuecat";
import { COINS_KEY, fetchCoins, type CoinBalances, type CoinsState } from "../coins/api";
import { DIVISAS_KEY, buyGcoin, type IapGcoinPack } from "./api";

// Compra de packs de gcoin (IAP CONSUMIBLE) vía RevenueCat. Los packs salen del
// Offering `gcoins` (NO el `default`, que es la suscripción Pro); los productos
// de la tienda son `com.recallyah.gcoins.100 / .330 / .600`.
//
// Tras el pago de Apple/Play, el cliente PIDE al backend que acredite
// (`POST /divisas/buy-gcoin`, verificado contra RevenueCat). El webhook es el
// otro camino; las dos claves son `purchase:<txId>` así no duplican. Si el pull
// falla, se espera un rato a que el webhook entre.
const PRODUCT_BY_GCOIN: Record<number, string> = {
  100: PRODUCT_IDS.gcoins100,
  330: PRODUCT_IDS.gcoins330,
  600: PRODUCT_IDS.gcoins600,
};

function latestTxId(info: CustomerInfo | null, productId: string): string | undefined {
  const txs = info?.nonSubscriptionTransactions ?? [];
  const match = txs
    .filter((t) => t.productIdentifier === productId)
    .sort((a, b) => String(b.purchaseDate).localeCompare(String(a.purchaseDate)))[0];
  return match?.transactionIdentifier;
}

async function esperarSaldo(antes: number, extra: number): Promise<CoinBalances | null> {
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 700));
    try {
      const s = await fetchCoins();
      if (s.balances.gcoin >= antes + extra) return s.balances;
    } catch {
      /* el webhook puede tardar; reintento */
    }
  }
  return null;
}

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
  const { user } = useAuth();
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

  const publicarSaldos = useCallback(
    (balances: CoinBalances) => {
      qc.setQueryData<CoinsState>(COINS_KEY, (curr) =>
        curr ? { ...curr, balances } : curr,
      );
      void qc.invalidateQueries({ queryKey: DIVISAS_KEY });
      void qc.invalidateQueries({ queryKey: COINS_KEY });
    },
    [qc],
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
      const gcoinAntes = qc.getQueryData<CoinsState>(COINS_KEY)?.balances.gcoin ?? 0;
      try {
        const r = await purchasePackage(pkg);
        if (r.cancelled) return;
        if (!r.ok) {
          void dialogError(i18n.t("common.ups"), i18n.t("store.geckoOffer.errorCompra"));
          return;
        }

        const platform: "ios" | "android" = Platform.OS === "ios" ? "ios" : "android";
        const receipt = JSON.stringify({
          appUserId: user?.id,
          transactionId: latestTxId(r.customerInfo, productId),
        });

        try {
          const res = await buyGcoin(platform, receipt);
          publicarSaldos(res.balances);
          void dialogExito(
            i18n.t("store.gcoinIap.hechaTitulo"),
            i18n.t("store.gcoinIap.hechaMensaje", { amount: pack.gcoin }),
          );
          return;
        } catch {
          // Pull falló (secret no configurado, red, etc.): esperar el webhook.
        }

        const balances = await esperarSaldo(gcoinAntes, pack.gcoin);
        if (balances) {
          publicarSaldos(balances);
          void dialogExito(
            i18n.t("store.gcoinIap.hechaTitulo"),
            i18n.t("store.gcoinIap.hechaMensaje", { amount: pack.gcoin }),
          );
          return;
        }

        void qc.invalidateQueries({ queryKey: DIVISAS_KEY });
        void qc.invalidateQueries({ queryKey: COINS_KEY });
        void dialogInfo(i18n.t("store.gcoinIap.hechaTitulo"), i18n.t("store.gcoinIap.pendienteMensaje"));
      } finally {
        setComprando(false);
      }
    },
    [comprando, packages, qc, user?.id, publicarSaldos],
  );

  return { listo, comprando, comprar, precioDe };
}

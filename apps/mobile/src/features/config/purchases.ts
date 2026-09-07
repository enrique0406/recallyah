import { useCallback, useEffect, useState } from "react";
import type { CustomerInfo, PurchasesPackage } from "react-native-purchases";
import { useAuth } from "../../auth/AuthContext";
import {
  PRODUCT_IDS,
  PRO_OFFERING_ID,
  findPackageByProductId,
  getOfferingSafe,
  isProEntitlementActive,
  purchasePackage,
  reconcileProFromEntitlement,
  restorePurchases,
} from "../revenuecat";

// Compra del plan Pro vía RevenueCat (reemplaza a `expo-iap`).
//
// El paquete sale del Offering `default` de RevenueCat; el producto es
// `com.recallyah.pro` (en Android, el base plan `com.recallyah.pro:monthly`).
// El precio SIEMPRE lo pone la tienda — hardcodearlo es motivo de rechazo (y de
// mentirle al usuario, que paga en su moneda con sus impuestos).

// Precio y título salen del `product` del paquete de RevenueCat.
export interface ProOffer {
  /** Precio formateado por la tienda ("$3.99", "₡2.000"). null = no hay producto. */
  displayPrice: string | null;
  title: string | null;
}

export type PurchaseState = "idle" | "loading" | "purchasing" | "verifying";

export interface ProCompra {
  disponible: boolean;
  offer: ProOffer;
  state: PurchaseState;
  busy: boolean;
  error: string | null;
  comprar: () => void | Promise<void>;
  restaurar: () => void | Promise<void>;
}

const OFERTA_VACIA: ProOffer = { displayPrice: null, title: null };

/**
 * Estado de compra del plan Pro.
 *
 * La regla que gobierna todo esto: **Pro se prende porque el entitlement `pro`
 * de RevenueCat está activo**, no porque el `purchasePackage` local haya
 * resuelto. RevenueCat valida el recibo contra la tienda; el cliente nunca es
 * fuente de verdad. `reconcileProFromEntitlement` refleja ese entitlement en
 * `user.isPro` (solo lo enciende), y con eso la hoja de Pro se cierra sola.
 */
export function usePro(): ProCompra {
  const { user, setUser } = useAuth();
  const [state, setState] = useState<PurchaseState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pkg, setPkg] = useState<PurchasesPackage | null>(null);

  // Paquete de Pro del Offering `default`. Sin RevenueCat (sin API key, sin
  // módulo nativo) o sin producto configurado, `pkg` queda null: la hoja muestra
  // Pro sin precio ni botón de compra, que es lo correcto.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const offering = await getOfferingSafe(PRO_OFFERING_ID, { fallbackToCurrent: true });
      const encontrado = offering
        ? findPackageByProductId(offering, PRODUCT_IDS.proMonthly)
        : null;
      if (!vivo) return;
      setPkg(encontrado);
      setState("idle");
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const aplicar = useCallback(
    (info: CustomerInfo | null) => reconcileProFromEntitlement(info, user, setUser),
    [user, setUser],
  );

  const comprar = useCallback(async () => {
    if (!pkg || state !== "idle") return;
    setError(null);
    setState("purchasing");
    const r = await purchasePackage(pkg);
    // Cerrar la hoja de compra sin pagar no es un error que gritarle al usuario.
    if (r.cancelled) {
      setState("idle");
      return;
    }
    if (!r.ok) {
      setError("No se pudo completar la compra. Probá de nuevo.");
      setState("idle");
      return;
    }
    setState("verifying");
    aplicar(r.customerInfo);
    if (!isProEntitlementActive(r.customerInfo)) {
      // Compra hecha pero el entitlement todavía no figura activo: puede tardar
      // unos segundos en propagar. "Restaurar compras" lo resuelve.
      setError(
        "Cobramos la compra pero todavía no se activó. Probá 'Restaurar compras' en un momento.",
      );
    }
    setState("idle");
  }, [pkg, state, aplicar]);

  /**
   * "Restaurar compras" — obligatorio para Apple (3.1.1). También es la salida
   * real de quien compró en otro dispositivo, reinstaló la app, o cuya compra no
   * terminó de propagar.
   */
  const restaurar = useCallback(async () => {
    if (state === "purchasing" || state === "verifying") return;
    setError(null);
    setState("verifying");
    const info = await restorePurchases();
    aplicar(info);
    if (!isProEntitlementActive(info)) {
      setError("No encontramos ninguna compra de Pro en esta cuenta de la tienda.");
    }
    setState("idle");
  }, [state, aplicar]);

  const offer: ProOffer = pkg
    ? { displayPrice: pkg.product.priceString ?? null, title: pkg.product.title ?? null }
    : OFERTA_VACIA;

  return {
    /** Hay paquete de Pro en el Offering: recién ahí se puede comprar de verdad. */
    disponible: !!pkg,
    offer,
    state,
    busy: state !== "idle",
    error,
    comprar,
    restaurar,
  };
}

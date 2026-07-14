import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { useIAP, type Purchase, type ProductSubscription } from "expo-iap";
import { api } from "../../lib/api";
import { useAuth } from "../../auth/AuthContext";

/**
 * ¿El módulo NATIVO de compras existe en este binario?
 *
 * `expo-iap` se agregó después del último build del dev client, y su hook intenta
 * conectarse a la tienda apenas se monta: en un binario sin el módulo eso tira
 * "Cannot find native module 'ExpoIap'" como promesa no capturada (visto en el
 * device). Con esta bandera, la hoja de Pro ni monta el hook y cae limpio a la
 * activación self-serve.
 *
 * Después del rebuild esto pasa a true solo y la compra real se enciende.
 */
export const IAP_DISPONIBLE = requireOptionalNativeModule("ExpoIap") !== null;

// Compras in-app del plan Pro (Play Billing + StoreKit 2 vía expo-iap).
//
// TODO(cuentas): el id del producto tiene que existir con ESTE nombre exacto en
// Play Console y en App Store Connect. Hasta que existan las cuentas, la tienda no
// devuelve ningún producto y la UI cae al estado "sin precio" (que es lo correcto:
// jamás mostrar un precio que no podemos cobrar).
export const PRO_PRODUCT_ID = "pro_monthly";

// El precio SIEMPRE sale de la tienda. Hardcodearlo es motivo de rechazo (y de
// mentirle al usuario: la tienda cobra en su moneda, con sus impuestos).
export interface ProOffer {
  /** Precio formateado por la tienda ("$3.99", "₡2.000"). null = no hay producto. */
  displayPrice: string | null;
  title: string | null;
}

// El token que el backend le va a mostrar a la tienda para verificar la compra.
//  · Android: el purchaseToken de Play.
//  · iOS: el originalTransactionId (con eso se consulta la App Store Server API).
function tokenDe(purchase: Purchase): string | null {
  if (Platform.OS === "ios") {
    const p = purchase as Purchase & { originalTransactionIdentifierIOS?: string | null };
    return p.originalTransactionIdentifierIOS ?? purchase.id ?? null;
  }
  return purchase.purchaseToken ?? null;
}

function ofertaDe(subs: ProductSubscription[]): ProOffer {
  const p = subs.find((s) => s.id === PRO_PRODUCT_ID) ?? subs[0];
  if (!p) return { displayPrice: null, title: null };
  return { displayPrice: p.displayPrice ?? null, title: p.title ?? null };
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

/**
 * Estado cuando NO hay módulo nativo de compras (dev client viejo, o tiendas sin
 * configurar). No se puede comprar: la hoja muestra Pro sin precio.
 */
export const SIN_COMPRAS: ProCompra = {
  disponible: false,
  offer: { displayPrice: null, title: null },
  state: "idle",
  busy: false,
  error: null,
  comprar: () => {},
  restaurar: () => {},
};

/**
 * Estado de compra del plan Pro.
 *
 * La regla que gobierna todo esto: **el Pro no se prende porque la compra local
 * haya salido bien, sino porque el SERVIDOR lo confirmó**. El flujo es
 * comprar → mandar el recibo a POST /billing/verify → el backend se lo pregunta a
 * la tienda → recién ahí se refleja. Un cliente parcheado puede decir "compré";
 * la tienda, no.
 */
export function usePro(): ProCompra {
  const { setUser } = useAuth();
  const [state, setState] = useState<PurchaseState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [offer, setOffer] = useState<ProOffer>({ displayPrice: null, title: null });

  // El recibo se verifica contra nuestro backend y, solo si confirma, refrescamos
  // el usuario (que trae isPro). `finishTransaction` va DESPUÉS de verificar: si
  // cerráramos la transacción antes y el verify fallara, la tienda ya no la
  // reintentaría y el usuario habría pagado sin recibir nada.
  const confirmar = useCallback(
    async (purchase: Purchase) => {
      const token = tokenDe(purchase);
      if (!token) {
        setError("La compra no trajo comprobante. Escribinos y lo resolvemos.");
        setState("idle");
        return;
      }
      setState("verifying");
      try {
        await api.verifyPurchase(Platform.OS === "ios" ? "apple" : "google", token);
        const me = await api.me();
        if (me) setUser(me);
        await finishTransaction({ purchase });
        setError(null);
      } catch {
        // No cerramos la transacción: que la tienda la reentregue y se reintente.
        setError("Cobramos la compra pero no pudimos activarla. Probá 'Restaurar compras'.");
      } finally {
        setState("idle");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setUser],
  );

  const {
    connected,
    subscriptions,
    availablePurchases,
    fetchProducts,
    requestPurchase,
    finishTransaction,
    getAvailablePurchases,
  } = useIAP({
    onPurchaseSuccess: (purchase) => void confirmar(purchase),
    onPurchaseError: (e) => {
      // Cancelar no es un error que haya que gritarle al usuario.
      const cancelada = String(e?.code ?? "").toLowerCase().includes("cancel");
      setError(cancelada ? null : "No se pudo completar la compra. Probá de nuevo.");
      setState("idle");
    },
  });

  // Producto de la tienda (precio real). Sin conexión con la tienda no hay oferta.
  useEffect(() => {
    if (!connected) return;
    let vivo = true;
    void (async () => {
      try {
        await fetchProducts({ skus: [PRO_PRODUCT_ID], type: "subs" });
      } catch {
        // Producto no configurado todavía (o build sin firmar): la UI muestra Pro
        // sin precio y sin botón de compra. No es un error del usuario.
      } finally {
        if (vivo) setState("idle");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [connected, fetchProducts]);

  useEffect(() => {
    setOffer(ofertaDe(subscriptions));
  }, [subscriptions]);

  const comprar = useCallback(async () => {
    if (state !== "idle") return;
    setError(null);
    setState("purchasing");
    try {
      await requestPurchase({
        type: "subs",
        request: {
          ios: { sku: PRO_PRODUCT_ID },
          android: { skus: [PRO_PRODUCT_ID] },
        },
      });
      // El resultado llega por onPurchaseSuccess / onPurchaseError.
    } catch {
      setError("No se pudo abrir la tienda. Probá de nuevo.");
      setState("idle");
    }
  }, [requestPurchase, state]);

  /**
   * "Restaurar compras" — obligatorio para Apple (3.1.1). También es la salida real
   * de quien compró en otro dispositivo, reinstaló la app, o cuyo verify falló.
   */
  const restaurar = useCallback(async () => {
    setError(null);
    setState("verifying");
    try {
      await getAvailablePurchases();
      const activa = availablePurchases.find((p) => p.productId === PRO_PRODUCT_ID);
      if (!activa) {
        setError("No encontramos ninguna compra en esta cuenta de la tienda.");
        setState("idle");
        return;
      }
      await confirmar(activa);
    } catch {
      setError("No pudimos restaurar la compra. Probá de nuevo.");
      setState("idle");
    }
  }, [availablePurchases, confirmar, getAvailablePurchases]);

  return {
    /** Hay producto en la tienda: recién ahí se puede comprar de verdad. */
    disponible: connected && !!offer.displayPrice,
    offer,
    state,
    busy: state !== "idle",
    error,
    comprar,
    restaurar,
  };
}

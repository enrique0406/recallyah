// Verificador de recibo de una compra de gcoin (IAP consumible). Separado del
// verificador de Pro (billing/) porque acá el producto es CONSUMIBLE y la fuente
// de verdad va a ser RevenueCat, no el recibo de Apple/Google directo.
//
// El puerto es minúsculo a propósito: recibe lo que mandó el cliente y devuelve
// los datos verificados que la lógica necesita — el id de transacción (ancla de
// idempotencia) y el productId (para resolver qué pack se compró). Que sea un
// puerto permite tener el stub de ahora y el RevenueCat real después sin tocar el
// caso de uso.

export interface GcoinIapReceipt {
  platform: 'ios' | 'android';
  /** Payload de compra que manda el cliente (token/recibo de RevenueCat). */
  receipt: string;
}

export interface VerifiedGcoinPurchase {
  /** Id único de la transacción → clave de idempotencia `purchase:<txId>`. */
  transactionId: string;
  /** Producto comprado, para resolver el pack (cuánta gcoin acreditar). */
  productId: string;
}

export interface GcoinIapVerifier {
  /** Verifica el recibo con el proveedor. Lanza si es inválido/no verificable. */
  verify(receipt: GcoinIapReceipt): Promise<VerifiedGcoinPurchase>;
}

export const GCOIN_IAP_VERIFIER = Symbol('GCOIN_IAP_VERIFIER');

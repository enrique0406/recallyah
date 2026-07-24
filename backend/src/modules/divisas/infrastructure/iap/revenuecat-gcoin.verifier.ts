import { Injectable, Logger } from '@nestjs/common';
import type {
  GcoinIapReceipt,
  GcoinIapVerifier,
  VerifiedGcoinPurchase,
} from '../../domain/gcoin-iap.verifier.port';

// Una transacción no-suscripción (consumible) tal como la devuelve RevenueCat.
interface RcNonSubscription {
  id: string;
  store_transaction_id?: string;
  purchase_date: string; // ISO; sirve para elegir la más reciente
  is_sandbox?: boolean;
}

interface RcSubscriberResponse {
  subscriber?: {
    // Mapa productId → lista de compras consumibles de ese producto.
    non_subscriptions?: Record<string, RcNonSubscription[]>;
  };
}

// Verificador de recibos de gcoin (IAP CONSUMIBLE) contra la API REST de RevenueCat.
//
// El cliente manda en `receipt` un JSON `{ appUserId, transactionId? }` (o, a secas,
// el app_user_id). Consultamos el subscriber en RevenueCat con la SECRET key del
// servidor y confirmamos que la transacción existe de verdad; nunca confiamos en el
// cliente para acreditar.
//
// DOBLE BARRERA (a propósito: un endpoint que acredita la moneda que se compra con
// plata no puede quedar abierto por error):
//   1. `IAP_GCOIN_ENABLED` (en el caso de uso) — off por defecto → 403.
//   2. `REVENUECAT_SECRET_KEY` — si falta, esto LANZA (no se acredita nada).
// Recién con ambas verdes se verifica y acredita (idempotente por store_transaction_id).
@Injectable()
export class RevenueCatGcoinVerifier implements GcoinIapVerifier {
  private readonly log = new Logger('RevenueCatGcoinVerifier');
  private static readonly API = 'https://api.revenuecat.com/v1/subscribers';

  private get secret(): string {
    return process.env.REVENUECAT_SECRET_KEY?.trim() ?? '';
  }

  async verify(receipt: GcoinIapReceipt): Promise<VerifiedGcoinPurchase> {
    if (!this.secret) {
      throw new Error('RevenueCat no configurado: falta REVENUECAT_SECRET_KEY.');
    }

    const { appUserId, transactionId } = this.parse(receipt.receipt);
    if (!appUserId) {
      throw new Error('Recibo de gcoin inválido: falta appUserId.');
    }

    const res = await fetch(`${RevenueCatGcoinVerifier.API}/${encodeURIComponent(appUserId)}`, {
      headers: { Authorization: `Bearer ${this.secret}`, 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      this.log.warn(`RevenueCat respondió ${res.status} para app_user_id=${appUserId}`);
      throw new Error(`RevenueCat rechazó la verificación (HTTP ${res.status}).`);
    }

    const body = (await res.json()) as RcSubscriberResponse;
    const nonSubs = body.subscriber?.non_subscriptions ?? {};

    // Elegir la transacción a acreditar: si el cliente indicó un transactionId, esa
    // exacta; si no, la compra de gcoin MÁS RECIENTE del subscriber. La idempotencia
    // real la garantiza el ledger (`purchase:<txId>`), así que reprocesar una ya
    // acreditada no duplica.
    let elegido: { productId: string; txId: string; date: string } | null = null;
    for (const [productId, txns] of Object.entries(nonSubs)) {
      for (const txn of txns ?? []) {
        const txId = txn.store_transaction_id ?? txn.id;
        if (!txId) continue;
        if (transactionId) {
          if (txId === transactionId) elegido = { productId, txId, date: txn.purchase_date };
        } else if (!elegido || txn.purchase_date > elegido.date) {
          elegido = { productId, txId, date: txn.purchase_date };
        }
      }
    }

    if (!elegido) {
      throw new Error('No se encontró la transacción de gcoin en RevenueCat.');
    }
    return { transactionId: elegido.txId, productId: elegido.productId };
  }

  // `receipt` puede venir como JSON `{ appUserId, transactionId? }` o como el
  // app_user_id pelado. Tolerar ambos evita acoplar el cliente a un formato rígido.
  private parse(receipt: string): { appUserId: string; transactionId?: string } {
    try {
      const o: unknown = JSON.parse(receipt);
      if (o && typeof o === 'object' && typeof (o as { appUserId?: unknown }).appUserId === 'string') {
        const obj = o as { appUserId: string; transactionId?: unknown };
        return {
          appUserId: obj.appUserId,
          transactionId: typeof obj.transactionId === 'string' ? obj.transactionId : undefined,
        };
      }
    } catch {
      // No era JSON: tratar el string como el app_user_id directo.
    }
    return { appUserId: receipt };
  }
}

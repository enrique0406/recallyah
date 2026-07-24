import { Injectable } from '@nestjs/common';
import type {
  GcoinIapReceipt,
  GcoinIapVerifier,
  VerifiedGcoinPurchase,
} from '../../domain/gcoin-iap.verifier.port';

// Verificador de recibos de gcoin vía RevenueCat.
//
// TODO(RevenueCat): implementar la verificación real cuando estén las keys y los
// productos creados (gcoin_100 / gcoin_330 / gcoin_600). El flujo será:
//   1. Recibir el app_user_id / receipt de RevenueCat desde el cliente.
//   2. Consultar la API REST de RevenueCat (Authorization: Bearer <SECRET_KEY>)
//      y validar que la transacción es real, del producto esperado y no reembolsada.
//   3. Devolver { transactionId, productId } — transactionId es el store_transaction_id,
//      que es estable y único (ancla de idempotencia del ledger).
//
// Hasta entonces LANZA: el endpoint además está detrás de IAP_GCOIN_ENABLED (off por
// defecto), así que nunca se llega acá en prod sin querer. Esta doble barrera es a
// propósito — un endpoint que acredita la moneda que se compra con plata NO puede
// quedar abierto por un flag olvidado.
@Injectable()
export class RevenueCatGcoinVerifier implements GcoinIapVerifier {
  verify(_receipt: GcoinIapReceipt): Promise<VerifiedGcoinPurchase> {
    return Promise.reject(
      new Error('GcoinIapVerifier: RevenueCat todavía no está configurado (faltan keys/productos).'),
    );
  }
}

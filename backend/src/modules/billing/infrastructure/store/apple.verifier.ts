import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, importPKCS8, decodeJwt, decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import {
  type StoreSubscription,
  type SubscriptionStatus,
} from '../../domain/subscription.types';

// Verificación contra la App Store Server API. Dos cosas distintas viven acá:
//
//  1. LLAMAR a Apple: hay que firmar un JWT ES256 con la key .p8 (Issuer ID, Key
//     ID). Se usa para preguntar el estado de una suscripción.
//  2. VERIFICAR lo que Apple firma: los recibos y las notificaciones vienen como
//     JWS firmado por Apple, con la cadena de certificados en el header (x5c). La
//     firma es lo único que prueba que el dato es de Apple y no de un atacante.
//
// TODO(cuentas): APPLE_ISSUER_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (el .p8 entero),
// APPLE_BUNDLE_ID. Sin eso esto no puede funcionar, y lo dice en vez de fingir.

const PROD_HOST = 'https://api.storekit.itunes.apple.com';
const SANDBOX_HOST = 'https://api.storekit-sandbox.itunes.apple.com';

interface JwsTransaction {
  transactionId: string;
  originalTransactionId: string;
  productId: string;
  expiresDate?: number; // epoch ms
  revocationDate?: number; // devuelto → se le quita el Pro YA
  bundleId?: string;
}

interface StatusResponse {
  data?: {
    lastTransactions?: {
      status: number; // 1 active, 2 expired, 3 retry(billing), 4 grace, 5 revoked
      signedTransactionInfo: string;
      signedRenewalInfo: string;
    }[];
  }[];
}

interface RenewalInfo {
  autoRenewStatus?: number; // 1 = renovará, 0 = cancelada
}

// status de Apple → nuestro estado normalizado.
const STATUS_MAP: Record<number, SubscriptionStatus> = {
  1: 'active',
  2: 'expired',
  3: 'grace_period', // billing retry: todavía tiene acceso
  4: 'grace_period',
  5: 'refunded', // revocada
};

@Injectable()
export class AppleVerifier {
  private readonly logger = new Logger(AppleVerifier.name);
  private readonly issuerId?: string;
  private readonly keyId?: string;
  private readonly privateKey?: string;
  private readonly bundleId: string;
  private readonly sandbox: boolean;

  constructor(config: ConfigService) {
    this.issuerId = config.get<string>('APPLE_ISSUER_ID');
    this.keyId = config.get<string>('APPLE_KEY_ID');
    // El .p8 con saltos de línea reales (en el .env viajan como \n literales).
    this.privateKey = config.get<string>('APPLE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
    this.bundleId = config.get<string>('APPLE_BUNDLE_ID') ?? 'com.recallyah.app';
    this.sandbox = config.get<string>('APPLE_SANDBOX') === 'true';
  }

  get configured(): boolean {
    return !!(this.issuerId && this.keyId && this.privateKey);
  }

  /**
   * Verifica un JWS firmado por Apple usando la cadena de certificados de su
   * header (x5c). Es lo que separa "Apple lo dijo" de "cualquiera lo dijo".
   *
   * TODO(cuentas): falta validar la cadena x5c contra el Apple Root CA G3 (que la
   * hoja la firme un intermedio de Apple y que ese suba hasta la raíz). Sin eso,
   * un atacante con un certificado PROPIO podría firmar un JWS y pasar esta
   * verificación. NO se puede ir a producción con compras sin cerrar esto.
   */
  async verifySignedPayload<T>(jws: string): Promise<T> {
    const header = decodeProtectedHeader(jws);
    const chain = header.x5c;
    if (!chain?.length) throw new BadRequestException('Recibo de Apple sin firma válida.');

    const leaf = `-----BEGIN CERTIFICATE-----\n${chain[0]}\n-----END CERTIFICATE-----`;
    const key = await importX509(leaf, header.alg ?? 'ES256');
    const { payload } = await jwtVerify(jws, key);
    return payload as T;
  }

  /** Estado real de una suscripción, preguntándole a Apple. */
  async verify(originalTransactionId: string): Promise<StoreSubscription> {
    const token = await this.signAuthToken();
    const host = this.sandbox ? SANDBOX_HOST : PROD_HOST;
    const url = `${host}/inApps/v1/subscriptions/${encodeURIComponent(originalTransactionId)}`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      this.logger.warn(`App Store Server API respondió ${res.status}`);
      throw new BadRequestException('No pudimos confirmar la compra con App Store.');
    }

    const body = (await res.json()) as StatusResponse;
    const last = body.data?.[0]?.lastTransactions?.[0];
    if (!last) throw new BadRequestException('Apple no reconoce esa suscripción.');

    const tx = await this.verifySignedPayload<JwsTransaction>(last.signedTransactionInfo);
    const renewal = await this.verifySignedPayload<RenewalInfo>(last.signedRenewalInfo);

    if (tx.bundleId && tx.bundleId !== this.bundleId) {
      // Recibo de OTRA app: no vale acá.
      throw new BadRequestException('Ese recibo no es de Recallyah.');
    }

    let status = STATUS_MAP[last.status] ?? 'expired';
    // Un reembolso pisa cualquier otro estado: la plata volvió.
    if (tx.revocationDate) status = 'refunded';
    // Si no se va a renovar pero todavía está vigente, es 'canceled' (no 'expired'):
    // el usuario pagó ese período y le corresponde hasta el final.
    else if (status === 'active' && renewal.autoRenewStatus === 0) status = 'canceled';

    return {
      platform: 'apple',
      productId: tx.productId,
      transactionId: tx.transactionId,
      purchaseToken: tx.originalTransactionId,
      status,
      expiresAt: tx.expiresDate ? new Date(tx.expiresDate) : null,
      autoRenewing: renewal.autoRenewStatus === 1,
    };
  }

  /** JWT ES256 para autenticarse contra la App Store Server API. */
  private async signAuthToken(): Promise<string> {
    if (!this.issuerId || !this.keyId || !this.privateKey) {
      throw new BadRequestException(
        'Las compras de iOS todavía no están configuradas en el servidor.',
      );
    }
    const key = await importPKCS8(this.privateKey, 'ES256');
    return new SignJWT({ bid: this.bundleId })
      .setProtectedHeader({ alg: 'ES256', kid: this.keyId, typ: 'JWT' })
      .setIssuer(this.issuerId)
      .setAudience('appstoreconnect-v1')
      .setIssuedAt()
      .setExpirationTime('20m') // Apple no acepta más de 1h
      .sign(key);
  }

  /** Lee el payload sin verificar (solo para logs/diagnóstico, nunca para decidir). */
  peek<T>(jws: string): T {
    return decodeJwt(jws) as T;
  }
}

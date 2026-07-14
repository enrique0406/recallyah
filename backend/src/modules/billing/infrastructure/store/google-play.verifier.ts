import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JWT } from 'google-auth-library';
import {
  PRO_PRODUCT_ID,
  type StoreSubscription,
  type SubscriptionStatus,
} from '../../domain/subscription.types';

// Verificación de una suscripción contra Google Play Developer API
// (purchases.subscriptionsv2.get). NUNCA se confía en lo que dice el cliente: el
// móvil manda el purchaseToken y acá se le pregunta a Google qué compró de verdad.
//
// TODO(cuentas): hace falta una service account con acceso a la app en Play
// Console (Play Console → Users and permissions → invitar a la SA con permiso de
// "View financial data"). Su JSON va en GOOGLE_PLAY_SA_JSON (el JSON entero, en
// una línea). Sin eso, esto no puede funcionar y lo dice claro en vez de fingir.

const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

// subscriptionState de la API v2 → nuestro estado normalizado.
const STATE_MAP: Record<string, SubscriptionStatus> = {
  SUBSCRIPTION_STATE_ACTIVE: 'active',
  SUBSCRIPTION_STATE_IN_GRACE_PERIOD: 'grace_period',
  SUBSCRIPTION_STATE_CANCELED: 'canceled',
  SUBSCRIPTION_STATE_EXPIRED: 'expired',
  // "on hold" y "paused" ya no dan acceso: el cobro falló y se acabó la gracia.
  SUBSCRIPTION_STATE_ON_HOLD: 'expired',
  SUBSCRIPTION_STATE_PAUSED: 'expired',
  SUBSCRIPTION_STATE_PENDING: 'expired', // compra sin completar: todavía no es Pro
};

interface SubscriptionV2Response {
  subscriptionState?: string;
  latestOrderId?: string;
  lineItems?: {
    productId?: string;
    expiryTime?: string;
    autoRenewingPlan?: { autoRenewEnabled?: boolean };
  }[];
}

@Injectable()
export class GooglePlayVerifier {
  private readonly logger = new Logger(GooglePlayVerifier.name);
  private readonly packageName: string;
  private readonly saJson: string | undefined;

  constructor(config: ConfigService) {
    this.packageName = config.get<string>('ANDROID_PACKAGE_NAME') ?? 'com.recallyah.app';
    this.saJson = config.get<string>('GOOGLE_PLAY_SA_JSON');
  }

  get configured(): boolean {
    return !!this.saJson;
  }

  async verify(purchaseToken: string): Promise<StoreSubscription> {
    if (!this.saJson) {
      throw new BadRequestException(
        'Las compras de Android todavía no están configuradas en el servidor.',
      );
    }

    const creds = JSON.parse(this.saJson) as { client_email: string; private_key: string };
    const client = new JWT({
      email: creds.client_email,
      key: creds.private_key,
      scopes: [SCOPE],
    });

    const url =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${encodeURIComponent(this.packageName)}/purchases/subscriptionsv2/tokens/` +
      `${encodeURIComponent(purchaseToken)}`;

    const res = await client.request<SubscriptionV2Response>({
      url,
      // Sin timeout, un cuelgue de Google cuelga el request del usuario (mismo
      // problema que ya se arregló en las otras llamadas externas).
      timeout: 10_000,
    });
    const data = res.data;

    const state = data.subscriptionState ?? '';
    const status = STATE_MAP[state];
    if (!status) {
      this.logger.warn(`subscriptionState desconocido de Play: ${state}`);
      throw new BadRequestException('No pudimos confirmar la compra con Google Play.');
    }

    const line = data.lineItems?.[0];
    const productId = line?.productId ?? PRO_PRODUCT_ID;
    const expiresAt = line?.expiryTime ? new Date(line.expiryTime) : null;

    // El id de la ORDEN es lo que identifica la transacción (y lo que hace
    // idempotente al verify). Si Google no lo manda (caso raro), caemos al token,
    // que también es único por compra.
    const transactionId = data.latestOrderId ?? purchaseToken;

    return {
      platform: 'google',
      productId,
      transactionId,
      purchaseToken,
      status,
      expiresAt,
      autoRenewing: line?.autoRenewingPlan?.autoRenewEnabled ?? false,
    };
  }
}

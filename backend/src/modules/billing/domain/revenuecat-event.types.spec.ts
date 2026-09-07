import {
  candidateUserIds,
  isProEntitlementEvent,
  isRefundEvent,
  mapEventToSubscriptionStatus,
  purchaseTokenOf,
  storeToPlatform,
  transactionIdOf,
  type RevenueCatEvent,
} from './revenuecat-event.types';

describe('mapEventToSubscriptionStatus', () => {
  const casos: [string, ReturnType<typeof mapEventToSubscriptionStatus>][] = [
    ['INITIAL_PURCHASE', 'active'],
    ['RENEWAL', 'active'],
    ['UNCANCELLATION', 'active'],
    ['PRODUCT_CHANGE', 'active'],
    ['SUBSCRIPTION_EXTENDED', 'active'],
    ['REFUND_REVERSED', 'active'],
    ['BILLING_ISSUE', 'grace_period'],
    ['CANCELLATION', 'canceled'], // sin cancel_reason de refund → baja voluntaria
    ['EXPIRATION', 'expired'],
    ['SUBSCRIPTION_PAUSED', 'expired'],
    ['NON_RENEWING_PURCHASE', null],
    ['TRANSFER', null],
    ['TEST', null],
    ['REFUND', null], // RevenueCat NO manda este tipo — no debe mapear a nada
    ['CUALQUIER_COSA', null],
  ];

  it.each(casos)('%s → %s', (type, esperado) => {
    expect(mapEventToSubscriptionStatus({ type } as RevenueCatEvent)).toBe(esperado);
  });

  it('CANCELLATION con cancel_reason CUSTOMER_SUPPORT → refunded', () => {
    expect(
      mapEventToSubscriptionStatus({
        type: 'CANCELLATION',
        cancel_reason: 'CUSTOMER_SUPPORT',
      }),
    ).toBe('refunded');
  });

  it('CANCELLATION con price negativo → refunded (respaldo si falta cancel_reason)', () => {
    expect(
      mapEventToSubscriptionStatus({ type: 'CANCELLATION', price: -9.99 }),
    ).toBe('refunded');
  });

  it('CANCELLATION con cancel_reason UNSUBSCRIBE → canceled', () => {
    expect(
      mapEventToSubscriptionStatus({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }),
    ).toBe('canceled');
  });
});

describe('isRefundEvent', () => {
  it('true si cancel_reason es CUSTOMER_SUPPORT', () => {
    expect(isRefundEvent({ cancel_reason: 'CUSTOMER_SUPPORT' })).toBe(true);
  });
  it('true si price es negativo', () => {
    expect(isRefundEvent({ price: -1.99 })).toBe(true);
  });
  it('false para baja voluntaria o sin datos', () => {
    expect(isRefundEvent({ cancel_reason: 'UNSUBSCRIBE' })).toBe(false);
    expect(isRefundEvent({ price: 0 })).toBe(false);
    expect(isRefundEvent({})).toBe(false);
  });
});

describe('isProEntitlementEvent', () => {
  it('true solo si entitlement_ids incluye "pro"', () => {
    expect(isProEntitlementEvent({ entitlement_ids: ['pro'] })).toBe(true);
    expect(isProEntitlementEvent({ entitlement_ids: ['otro', 'pro'] })).toBe(true);
  });
  it('false si no está, es null, o falta', () => {
    expect(isProEntitlementEvent({ entitlement_ids: ['gcoins'] })).toBe(false);
    expect(isProEntitlementEvent({ entitlement_ids: null })).toBe(false);
    expect(isProEntitlementEvent({})).toBe(false);
  });
});

describe('candidateUserIds', () => {
  it('orden: app_user_id → original_app_user_id → aliases → transferred_to', () => {
    expect(
      candidateUserIds({
        app_user_id: 'a',
        original_app_user_id: 'b',
        aliases: ['c', 'd'],
        transferred_to: ['e'],
      }),
    ).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('descarta anónimos de RevenueCat y duplicados', () => {
    expect(
      candidateUserIds({
        app_user_id: '$RCAnonymousID:abc',
        original_app_user_id: 'u1',
        aliases: ['u1', '$RCAnonymousID:xyz', 'u2'],
      }),
    ).toEqual(['u1', 'u2']);
  });

  it('vacío si no hay ninguno usable', () => {
    expect(candidateUserIds({ app_user_id: '$RCAnonymousID:abc' })).toEqual([]);
    expect(candidateUserIds({})).toEqual([]);
  });
});

describe('storeToPlatform', () => {
  it('mapea Apple/Google y descarta el resto', () => {
    expect(storeToPlatform('PLAY_STORE')).toBe('google');
    expect(storeToPlatform('APP_STORE')).toBe('apple');
    expect(storeToPlatform('MAC_APP_STORE')).toBe('apple');
    expect(storeToPlatform('STRIPE')).toBeNull();
    expect(storeToPlatform('PROMOTIONAL')).toBeNull();
    expect(storeToPlatform(undefined)).toBeNull();
  });
});

describe('transactionIdOf / purchaseTokenOf', () => {
  it('transactionId: transaction_id → original_transaction_id → id', () => {
    expect(transactionIdOf({ transaction_id: 't', original_transaction_id: 'o', id: 'e' })).toBe('t');
    expect(transactionIdOf({ original_transaction_id: 'o', id: 'e' })).toBe('o');
    expect(transactionIdOf({ id: 'e' })).toBe('e');
  });
  it('purchaseToken: original_transaction_id → transaction_id → id', () => {
    expect(purchaseTokenOf({ transaction_id: 't', original_transaction_id: 'o', id: 'e' })).toBe('o');
    expect(purchaseTokenOf({ transaction_id: 't', id: 'e' })).toBe('t');
    expect(purchaseTokenOf({ id: 'e' })).toBe('e');
  });
});

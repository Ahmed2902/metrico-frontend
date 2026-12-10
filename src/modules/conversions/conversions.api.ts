import { storeApi } from '@/shared/lib/store-api';

export type AdProvider = 'META' | 'TIKTOK' | 'GOOGLE_ADS';
export const providerNames: Record<AdProvider, string> = {
  META: 'Meta',
  TIKTOK: 'TikTok',
  GOOGLE_ADS: 'Google Ads',
};

export type DestinationInput = {
  provider: AdProvider;
  externalId: string;
  displayName?: string;
  accessToken?: string;
  testEventCode?: string;
  customerId?: string;
  loginCustomerId?: string;
  googleConsentMode?: 'ACCOUNT_DEFAULT' | 'GRANTED';
};

export type Destination = {
  id: string;
  provider: AdProvider;
  externalId: string;
  displayName: string | null;
  status: 'ACTIVE' | 'DISABLED';
  configJson: {
    deliveryMode?: 'LIVE' | 'SHADOW' | 'PAUSED';
    enhancedMatching?: boolean;
    funnelEvents?: boolean;
    customerId?: string;
    loginCustomerId?: string;
    googleConsentMode?: 'ACCOUNT_DEFAULT' | 'GRANTED';
    testEventCode?: string;
    authSource?: 'META_CONNECTION' | 'GOOGLE_ADS_CONNECTION';
    adAccountId?: string;
  } | null;
};

export type ManagedConversionOption = {
  id: string;
  name: string;
  accountName: string;
  adAccountId: string;
  lastActivityAt: string | null;
};

export type ManagedConversionOptions = {
  provider: AdProvider;
  automaticSetupAvailable: boolean;
  ready: boolean;
  needsPermission: boolean;
  needsAdAccountSelection: boolean;
  options: ManagedConversionOption[];
};

export type PaidTouch = { provider: AdProvider; observedAt: string; basis: string; campaign: string | null; ad: string | null };
export type RoutingSummary = { policy: string; windowDays: number; eligibleProviders: AdProvider[]; touches: PaidTouch[]; lastPaidTouch: PaidTouch | null; reason: string; ambiguousTouches: number };
export type PurchaseRouting = { order: { id: string; name: string; isTest: boolean }; routing: RoutingSummary; channels: Array<{ provider: AdProvider; sourceEligible: boolean; enabled: boolean; decision: string }> };
export function getPurchaseRouting(storeId: string, orderId: string) { return storeApi<PurchaseRouting>(storeId, `/conversion-delivery/orders/${encodeURIComponent(orderId)}/routing`); }

export type ConversionDelivery = {
  sourceOrderId?: string | null;
  routingEvidence?: RoutingSummary | null;
  reasonCode?: string | null;
  id: string;
  provider: AdProvider;
  shopifyOrderId: string | null;
  eventName: string;
  eventAt: string;
  value: string | null;
  currencyCode: string | null;
  status: 'PENDING' | 'PROCESSING' | 'RETRY' | 'DELIVERED' | 'DEAD' | 'SKIPPED';
  attempts: number;
  nextAttemptAt: string;
  deliveredAt: string | null;
  lastError: string | null;
  destination: { id: string; externalId: string; displayName: string | null };
};

/** The store's event-sharing destinations for the channels asked about. TikTok only unless a screen asks for more: Events and Testing still list TikTok alone. */
export function getConversionDestinations(storeId: string, providers: AdProvider[] = ['TIKTOK']) {
  return storeApi<{ items: Destination[] }>(storeId, '/conversion-delivery/destinations')
    .then(data => ({ ...data, items: data.items.filter(item => providers.includes(item.provider)) }));
}

export type TrackingTestResult = {
  provider: AdProvider;
  status: 'TEST_EVENT_ACCEPTED' | 'VALIDATION_PASSED';
  testId: string;
  providerRequestId: string | null;
  checkedAt: string;
  liveDeliveryVerified: false;
  validationWarningCount: number;
};

export function testTrackingDestination(storeId: string, id: string, testEventCode?: string) {
  return storeApi<TrackingTestResult>(storeId, `/conversion-delivery/destinations/${encodeURIComponent(id)}/test`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(testEventCode ? { testEventCode } : {}),
  });
}

export function getManagedConversionOptions(storeId: string, provider: AdProvider) {
  return storeApi<ManagedConversionOptions>(
    storeId,
    `/conversion-delivery/setup-options?provider=${encodeURIComponent(provider)}`,
  );
}

export function enableManagedConversionDestination(
  storeId: string,
  provider: AdProvider,
  optionId: string,
) {
  return storeApi<Destination>(storeId, '/conversion-delivery/managed-destinations', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ provider, optionId }),
  });
}

export function beginMetaPurchaseSharingPermission(storeId: string) {
  return storeApi<{ authorizationUrl: string }>(storeId, '/integrations/meta/tracking/permission', {
    method: 'POST',
  });
}

export function saveConversionDestination(storeId: string, input: DestinationInput) {
  return storeApi<Destination>(storeId, '/conversion-delivery/destinations', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function disableConversionDestination(storeId: string, id: string) {
  return storeApi<Destination>(
    storeId,
    `/conversion-delivery/destinations/${encodeURIComponent(id)}/disable`,
    { method: 'POST' },
  );
}

export function getConversionDeliveries(storeId: string, _provider: AdProvider | '') {
  void _provider;
  return storeApi<{ items: ConversionDelivery[] }>(
    storeId,
    `/conversion-delivery/deliveries?limit=50&provider=TIKTOK`,
  ).then(data => ({ ...data, items: data.items.filter(item => item.provider === 'TIKTOK') }));
}


export type PurchaseTestOrder = { id: string; name: string; shopifyCreatedAt: string; purchaseEventAt?: string; currentTotalAmount: string | null; currencyCode: string };
export type PurchaseTestResult = { id: string; eventKey: string; provider: AdProvider; status: string; reasonCode: string | null; lastError?: string | null; providerRequestId?: string | null; eventAt?: string; deliveredAt?: string | null; matchCoverage?: Record<string, boolean> | null; shopifyOrderId?: string | null; value?: string | null; currencyCode?: string | null; testOnly: true; googleValidationOnly: boolean };
export function getPurchaseTestOrders(storeId: string) {
  return storeApi<{ orders: PurchaseTestOrder[] }>(storeId, '/conversion-delivery/test-orders');
}
export function queuePurchaseTest(storeId: string, destinationId: string, orderId: string, testEventCode?: string) {
  return storeApi<PurchaseTestResult>(storeId, `/conversion-delivery/destinations/${encodeURIComponent(destinationId)}/test-purchase`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderId, ...(testEventCode ? { testEventCode } : {}) }),
  });
}
export function getPurchaseTestResult(storeId: string, id: string) {
  return storeApi<PurchaseTestResult>(storeId, `/conversion-delivery/tests/${encodeURIComponent(id)}`);
}



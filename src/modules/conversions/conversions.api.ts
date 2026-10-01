import { storeApi } from '@/shared/lib/store-api';
export type AdProvider = 'META' | 'TIKTOK' | 'GOOGLE_ADS';
export const providerNames: Record<AdProvider, string> = { META: 'Meta', TIKTOK: 'TikTok', GOOGLE_ADS: 'Google Ads' };
export type DestinationInput = {
  provider: AdProvider; externalId: string; displayName?: string; accessToken?: string; testEventCode?: string;
  customerId?: string; loginCustomerId?: string; googleConsentMode?: 'ACCOUNT_DEFAULT' | 'GRANTED';
};
export type Destination = {
  id: string; provider: AdProvider; externalId: string; displayName: string | null; status: 'ACTIVE' | 'DISABLED';
  configJson: { customerId?: string; loginCustomerId?: string; googleConsentMode?: 'ACCOUNT_DEFAULT' | 'GRANTED'; testEventCode?: string } | null;
};
export type ConversionDelivery = {
  id: string; provider: AdProvider; shopifyOrderId: string; eventName: string; eventAt: string;
  value: string; currencyCode: string; status: 'PENDING' | 'PROCESSING' | 'RETRY' | 'DELIVERED' | 'DEAD' | 'SKIPPED';
  attempts: number; nextAttemptAt: string; deliveredAt: string | null; lastError: string | null;
  destination: { id: string; externalId: string; displayName: string | null };
};
export function getConversionDestinations(storeId: string) { return storeApi<{ items: Destination[] }>(storeId, '/conversion-delivery/destinations'); }
export function saveConversionDestination(storeId: string, input: DestinationInput) {
  return storeApi<Destination>(storeId, '/conversion-delivery/destinations', { method: 'PUT', body: JSON.stringify(input) });
}
export function disableConversionDestination(storeId: string, id: string) {
  return storeApi<Destination>(storeId, `/conversion-delivery/destinations/${encodeURIComponent(id)}/disable`, { method: 'POST' });
}
export function getConversionDeliveries(storeId: string, provider: AdProvider | '') {
  return storeApi<{ items: ConversionDelivery[] }>(storeId, `/conversion-delivery/deliveries?limit=50${provider ? `&provider=${provider}` : ''}`);
}

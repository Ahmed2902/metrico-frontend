import { storeApi } from '@/shared/lib/store-api';
import type { AdProvider } from '@/modules/conversions/conversions.api';
export type ReconciliationState = {
  id: string; provider: AdProvider; status: 'IDLE' | 'RUNNING' | 'BACKOFF' | 'SUSPENDED';
  nextDailyAt: string | null; nextCatalogAt: string | null; manualRequestedAt: string | null;
  urgentAt: string | null; urgentKinds: string[]; lastStartedAt: string | null; lastSucceededAt: string | null;
  lastCatalogSucceededAt: string | null; retryAt: string | null; failureCount: number; suspendedReason: string | null; lastError: string | null;
};
export type SyncRequest = { provider: AdProvider; status: 'QUEUED' | 'RUNNING' | 'COOLDOWN'; reconciliationId: string; queuedAt?: string; retryAt?: string };
export function getAdvertisingReconciliation(storeId: string) { return storeApi<{ providers: ReconciliationState[] }>(storeId, '/advertising/reconciliation'); }
export function requestAdvertisingSync(storeId: string, provider: AdProvider) { return storeApi<SyncRequest>(storeId, `/advertising/reconciliation/${provider}/sync`, { method: 'POST' }); }

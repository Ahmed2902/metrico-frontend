export type GoogleAdsConnectionStatus = "ACTIVE" | "REAUTH_REQUIRED" | "DISCONNECTED";
export type GoogleAdsSyncStatus = "SUCCEEDED" | "PARTIAL" | "FAILED";
export type GoogleAdsSyncMode = "HISTORICAL" | "INCREMENTAL";

export type GoogleAdsStatus = null | {
  id: string;
  status: GoogleAdsConnectionStatus;
  selectedCustomerIds: string[];
  scopes: string[];
  apiVersion: string;
  lastSyncedAt: string | null;
  lastSyncStatus: GoogleAdsSyncStatus | null;
  lastSyncError: string | null;
};

export type GoogleAdsCustomer = {
  customerId: string;
  loginCustomerId: string | null;
  descriptiveName: string;
  status: string;
  currencyCode: string;
  timeZone: string;
  manager: boolean;
  testAccount: boolean;
  level: number;
  parentCustomerId: string | null;
};

export type GoogleAdsCustomers = {
  customers: GoogleAdsCustomer[];
  permissions: unknown;
};

export type GoogleAdsSyncFailure = {
  customerId?: string;
  stage?: string;
  code?: string;
  message?: string;
  [key: string]: unknown;
};

export type GoogleAdsSyncResult = {
  recordsRead: number;
  recordsWritten: number;
  partial: boolean;
  failures: GoogleAdsSyncFailure[];
  mappings: {
    productMappings: number;
    collectionMappings: number;
    unmappedAds: number;
  };
};

export type AdvertisingSyncRequest = { provider: "META" | "TIKTOK" | "GOOGLE_ADS"; status: "QUEUED" | "RUNNING" | "COOLDOWN"; reconciliationId: string; queuedAt?: string; retryAt?: string };

import type { PixelInstallationStatus } from "@/modules/pixel/pixel.types";
import type { ConnectionStatus, StoreRole } from "@/modules/shopify/shopify.types";

export type SessionConnection = {
  status: ConnectionStatus;
  lastSyncedAt: string | null;
};

export type SessionPixelInstallation = {
  status: PixelInstallationStatus;
  lastEventAt: string | null;
  lastError: string | null;
};

/** Store shape returned by GET /v1/stores. */
export type SessionStore = {
  id: string;
  name: string;
  myshopifyDomain: string;
  currencyCode: string;
  ianaTimezone: string;
  /** True for a Shopify development store. Demo data is only offered on these. Absent (an older backend) reads as a real store. */
  isDevelopmentStore?: boolean;
  role?: StoreRole;
  shopifyConnection: SessionConnection | null;
  metaConnection: SessionConnection | null;
  tiktokConnection: SessionConnection | null;
  /** Added with the dynamic ad-channel scope. Older backends omit it, which reads as not connected. */
  googleAdsConnection?: SessionConnection | null;
  pixelInstallation: SessionPixelInstallation | null;
};

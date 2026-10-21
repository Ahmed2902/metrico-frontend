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
  role?: StoreRole;
  shopifyConnection: SessionConnection | null;
  metaConnection: SessionConnection | null;
  windsorMetaConnection?: { authorizedAt: string | null; accountId: string | null } | null;
  tiktokConnection: SessionConnection | null;
  pixelInstallation: SessionPixelInstallation | null;
};

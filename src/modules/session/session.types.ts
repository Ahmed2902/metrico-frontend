import type { ConnectionStatus, StoreRole } from "@/modules/shopify/shopify.types";

export type SessionConnection = {
  status: ConnectionStatus;
  lastSyncedAt: string | null;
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
  tiktokConnection: SessionConnection | null;
};

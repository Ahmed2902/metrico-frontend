import type { ConnectionStatus, StoreRole } from "@/modules/shopify/shopify.types";

/** Store shape returned by GET /v1/stores. */
export type SessionStore = {
  id: string;
  name: string;
  myshopifyDomain: string;
  currencyCode: string;
  ianaTimezone: string;
  role?: StoreRole;
  shopifyConnection: { status: ConnectionStatus } | null;
  metaConnection: { status: ConnectionStatus } | null;
  tiktokConnection: { status: ConnectionStatus } | null;
};

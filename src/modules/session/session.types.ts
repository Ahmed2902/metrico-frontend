import type { ConnectionStatus, StoreRole } from "@/modules/shopify/shopify.types";

/**
 * Store shape returned by GET /v1/stores.
 *
 * The backend intentionally flattens the current user's StoreMembership into
 * the top-level `role` field and does not expose the memberships collection.
 * Keep this session-facing contract separate from provider/domain models so
 * UI components don't reach into persistence-shaped relations.
 */
export type SessionStore = {
  id: string;
  name: string;
  myshopifyDomain: string;
  currencyCode: string;
  ianaTimezone: string;
  role?: StoreRole;
  shopifyConnection: { status: ConnectionStatus } | null;
  metaConnection: { status: ConnectionStatus } | null;
};

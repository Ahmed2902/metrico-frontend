"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { LocationRow } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, relativeTime } from "@/shared/lib/format";

function addressText(value: unknown) {
  if (!value || typeof value !== "object") return "No address returned";
  const row = value as Record<string, unknown>;
  const parts = [row.address1, row.address2, row.city, row.province, row.zip, row.country]
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
  return parts.length ? parts.join(", ") : "No address returned";
}

export function LocationsScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const locations = useShopifyResource<LocationRow[]>(connected ? "/locations" : null);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Commerce" title="Locations" description="Shopify inventory and fulfillment context by location." /><StatePanel title="Connect Shopify to load locations." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const rows = locations.data ?? [];
  const available = rows.reduce((sum, location) => sum + location.availableInventory, 0);
  const onHand = rows.reduce((sum, location) => sum + location.onHandInventory, 0);
  const incoming = rows.reduce((sum, location) => sum + location.incomingInventory, 0);

  return (
    <div className="feature-page locations-page commerce-v2-page">
      <PageHeader
        eyebrow="Commerce"
        title="Locations"
        description={`${formatNumber(rows.length)} locations · inventory distribution and fulfillment capability`}
        actions={<button className="secondary-button" onClick={() => void locations.reload()}>{locations.loading ? "Refreshing…" : "Refresh"}</button>}
      />

      <section className="commerce-summary-strip location-summary-strip" aria-label="Location summary">
        <div><span>Locations</span><strong>{formatNumber(rows.length)}</strong><small>{rows.filter((row) => row.isActive).length} active</small></div>
        <div><span>Available</span><strong>{formatNumber(available)}</strong><small>Across synced locations</small></div>
        <div><span>On hand</span><strong>{formatNumber(onHand)}</strong><small>Physical stock state</small></div>
        <div><span>Incoming</span><strong>{formatNumber(incoming)}</strong><small>Across synced locations</small></div>
      </section>

      {locations.loading && !locations.data ? <LocationsSkeleton /> : locations.error ? (
        <StatePanel tone="error" title="Locations could not be loaded." description={locations.error} action={<button className="secondary-button" onClick={() => void locations.reload()}>Retry</button>} />
      ) : rows.length ? (
        <section className="commerce-v2-surface locations-table-surface">
          <div className="table-wrap commerce-v2-table-wrap">
            <table className="premium-table commerce-v2-table locations-table">
              <thead>
                <tr><th>Location</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Capabilities</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((location) => (
                  <tr key={location.id}>
                    <td>
                      <div className="table-primary commerce-location-name">
                        <strong>{location.name}</strong>
                        <span>{addressText(location.addressJson)}</span>
                        <small>Updated {relativeTime(location.shopifyUpdatedAt)}</small>
                      </div>
                    </td>
                    <td className="numeric-cell"><strong>{formatNumber(location.availableInventory)}</strong><span className="cell-subtle">available</span></td>
                    <td className="numeric-cell"><strong>{formatNumber(location.onHandInventory)}</strong><span className="cell-subtle">on hand</span></td>
                    <td className="numeric-cell"><strong>{formatNumber(location.incomingInventory)}</strong><span className="cell-subtle">incoming</span></td>
                    <td>
                      <div className="location-capabilities commerce-capability-list" aria-label={`${location.name} capabilities`}>
                        <Capability label="Fulfills online orders" enabled={location.fulfillsOnlineOrders} />
                        <Capability label="Ships inventory" enabled={location.shipsInventory} />
                        <Capability label="Active inventory" enabled={location.hasActiveInventory} />
                      </div>
                    </td>
                    <td><StatusBadge status={location.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                    <td><Link className="row-action" href={`/app/inventory?locationId=${location.id}`}>Inventory →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : <StatePanel title="No Shopify locations were imported." description="Run catalog/inventory sync from Connections and confirm the app has read_locations access." action={<Link className="secondary-button" href="/app/integrations">Open connections</Link>} />}
    </div>
  );
}

function Capability({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <span className={enabled ? "commerce-capability is-enabled" : "commerce-capability"}>
      <i aria-hidden="true" />
      {label}
    </span>
  );
}

function LocationsSkeleton() {
  return (
    <section className="commerce-v2-surface commerce-v2-skeleton" aria-label="Loading locations" aria-busy="true">
      <div className="commerce-v2-skeleton-table">{Array.from({ length: 5 }, (_, index) => <span key={index} />)}</div>
    </section>
  );
}

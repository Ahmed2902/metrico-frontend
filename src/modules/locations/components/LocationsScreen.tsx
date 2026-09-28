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
    return <div className="feature-page"><PageHeader eyebrow="Commerce" title="Locations" description="Shopify inventory and fulfillment context by physical or logical location." /><StatePanel title="Connect Shopify to load locations." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const rows = locations.data ?? [];
  const available = rows.reduce((sum, location) => sum + location.availableInventory, 0);
  const onHand = rows.reduce((sum, location) => sum + location.onHandInventory, 0);
  const incoming = rows.reduce((sum, location) => sum + location.incomingInventory, 0);

  return (
    <div className="feature-page locations-page">
      <PageHeader
        eyebrow="Commerce"
        title="Locations"
        description="Where inventory lives, which locations fulfill online orders, and where incoming stock is landing."
        actions={<button className="secondary-button" onClick={() => void locations.reload()}>Refresh</button>}
      />

      <section className="location-summary-strip" aria-label="Location summary">
        <div><span>Locations</span><strong>{formatNumber(rows.length)}</strong><small>{rows.filter((row) => row.isActive).length} active</small></div>
        <div><span>Available</span><strong>{formatNumber(available)}</strong><small>Across synced locations</small></div>
        <div><span>On hand</span><strong>{formatNumber(onHand)}</strong><small>Physical stock state</small></div>
        <div><span>Incoming</span><strong>{formatNumber(incoming)}</strong><small>Across synced locations</small></div>
      </section>

      {locations.loading ? <StatePanel eyebrow="LOCATIONS" title="Loading Shopify locations…" /> : locations.error ? <StatePanel tone="error" title="Locations could not be loaded." description={locations.error} action={<button className="secondary-button" onClick={() => void locations.reload()}>Retry</button>} /> : rows.length ? (
        <section className="location-card-grid">
          {rows.map((location) => (
            <article className="location-card" key={location.id}>
              <div className="location-card-head">
                <div><span>Shopify location</span><h2>{location.name}</h2><p>{addressText(location.addressJson)}</p></div>
                <StatusBadge status={location.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>

              <div className="location-inventory-grid">
                <div><span>Available</span><strong>{formatNumber(location.availableInventory)}</strong></div>
                <div><span>On hand</span><strong>{formatNumber(location.onHandInventory)}</strong></div>
                <div><span>Incoming</span><strong>{formatNumber(location.incomingInventory)}</strong></div>
                <div><span>Levels</span><strong>{formatNumber(location.inventoryLevelCount)}</strong></div>
              </div>

              <div className="location-capabilities" aria-label={`${location.name} capabilities`}>
                <span className={location.fulfillsOnlineOrders ? "enabled" : ""}><i /> Fulfills online orders</span>
                <span className={location.shipsInventory ? "enabled" : ""}><i /> Ships inventory</span>
                <span className={location.hasActiveInventory ? "enabled" : ""}><i /> Active inventory</span>
              </div>

              <div className="location-card-footer">
                <span>Updated {relativeTime(location.shopifyUpdatedAt)}</span>
                <Link href={`/app/inventory?locationId=${location.id}`}>Inspect inventory →</Link>
              </div>
            </article>
          ))}
        </section>
      ) : <StatePanel title="No Shopify locations were imported." description="Run catalog/inventory sync from Connections and confirm the app has read_locations access." action={<Link className="secondary-button" href="/app/integrations">Open connections</Link>} />}
    </div>
  );
}

"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { InventoryAnalyticsList } from "@/modules/analytics/analytics.types";
import { getInventoryAnalytics } from "@/modules/analytics/analytics.api";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { LocationRow } from "@/modules/shopify/shopify.types";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  WorkspacePage,
  ReportPanel,
  PaginationControls,
} from "@/shared/components/merchant/Workspace";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber } from "@/shared/lib/format";
export function InventoryScreen() {
  const { store } = useSession();
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState(params.get("locationId") ?? "");
  const [filter, setFilter] = useState("ALL");
  const inventory = useApiResource(
    store ? `inventory:${store.id}:${page}` : null,
    () => getInventoryAnalytics(store!.id, { page, limit: 50 }),
  );
  const locations = useShopifyResource<LocationRow[]>(
    store ? "/locations" : null,
  );
  const rows = (inventory.data?.items ?? [])
    .flatMap<
      InventoryAnalyticsList["items"][number] & {
        level:
          InventoryAnalyticsList["items"][number]["locations"][number] | null;
      }
    >((row) =>
      row.locations.length
        ? row.locations.map((level) => ({ ...row, level }))
        : [{ ...row, level: null }],
    )
    .filter(
      (row) =>
        (!location || row.level?.location.id === location) &&
        (filter !== "LOW" ||
          (row.tracked && (row.level?.available ?? row.available) <= 5)) &&
        `${row.product.title} ${row.variant.title} ${row.variant.sku ?? ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  if (!store) return null;
  return (
    <WorkspacePage
      title="Inventory"
      description="Current stock by product, variant and location."
    >
      <ReportPanel
        title="Stock"
        action={
          <button
            className="secondary-button"
            onClick={() => void inventory.reload()}
          >
            Refresh stock
          </button>
        }
      >
        <div className="report-toolbar">
          <input
            type="search"
            aria-label="Search inventory"
            placeholder="Search product, variant or SKU"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            <option value="">All locations</option>
            {locations.data?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Inventory filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All stock</option>
            <option value="LOW">Low stock (5 or fewer)</option>
          </select>
        </div>
        {inventory.error ? (
          <StatePanel
            tone="error"
            title="Inventory could not be loaded."
            action={
              <button onClick={() => void inventory.reload()}>Retry</button>
            }
          />
        ) : inventory.loading && !inventory.data ? (
          <p className="report-empty">Loading inventory…</p>
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Product / variant</th>
                  <th>SKU</th>
                  <th>Location</th>
                  <th className="num">On hand</th>
                  <th className="num">Available</th>
                  <th className="num">Committed</th>
                  <th className="num">Incoming</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.inventoryItemId}:${row.level?.location.id ?? "all"}`}
                  >
                    <td>
                      <Link href={`/app/products/${row.product.id}`}>
                        <ProductIdentity
                          productId={row.product.id}
                          title={row.product.title}
                        />
                      </Link>
                      <small>
                        {row.variant.displayName ?? row.variant.title}
                      </small>
                    </td>
                    <td>{row.variant.sku ?? "—"}</td>
                    <td>{row.level?.location.name ?? "All locations"}</td>
                    {[
                      row.level?.onHand ?? row.onHand,
                      row.level?.available ?? row.available,
                      row.level?.committed ?? row.committed,
                      row.level?.incoming ?? row.incoming,
                    ].map((value, i) => (
                      <td
                        className="num"
                        key={i}
                        style={
                          i === 1 && row.tracked && value <= 5
                            ? {
                                color:
                                  value <= 0
                                    ? "var(--ui-danger)"
                                    : "var(--ui-warning)",
                              }
                            : undefined
                        }
                      >
                        {row.tracked ? formatNumber(value) : "Untracked"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length ? (
              <p className="report-empty">No stock matches these filters.</p>
            ) : null}
          </div>
        )}
        {inventory.data ? (
          <PaginationControls
            page={page}
            pages={inventory.data.pagination.totalPages}
            total={inventory.data.pagination.total}
            onChange={setPage}
            busy={inventory.loading}
          />
        ) : null}
      </ReportPanel>
      <ReportPanel title="Locations">
        {locations.error ? (
          <StatePanel
            tone="error"
            title="Locations could not be loaded."
            action={
              <button onClick={() => void locations.reload()}>Retry</button>
            }
          />
        ) : (
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Location</th>
                  <th>Address</th>
                  <th className="num">Available</th>
                  <th className="num">On hand</th>
                  <th className="num">Incoming</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {locations.data?.map((item) => (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{address(item.addressJson)}</td>
                    <td className="num">
                      {formatNumber(item.availableInventory)}
                    </td>
                    <td className="num">
                      {formatNumber(item.onHandInventory)}
                    </td>
                    <td className="num">
                      {formatNumber(item.incomingInventory)}
                    </td>
                    <td>
                      <StatusBadge
                        status={item.isActive ? "ACTIVE" : "INACTIVE"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!locations.data?.length ? (
              <p className="report-empty">
                {locations.loading
                  ? "Loading locations…"
                  : "No locations imported yet."}
              </p>
            ) : null}
          </div>
        )}
      </ReportPanel>
    </WorkspacePage>
  );
}
function address(value: unknown) {
  if (!value || typeof value !== "object") return "—";
  const a = value as Record<string, unknown>;
  return (
    [a.city, a.province, a.country]
      .filter((v) => typeof v === "string")
      .join(", ") || "—"
  );
}

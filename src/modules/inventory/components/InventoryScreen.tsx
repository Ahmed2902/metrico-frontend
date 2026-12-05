"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { getInventoryAnalytics } from "@/modules/analytics/analytics.api";
import { getInventoryPlanningSettings } from "@/modules/intelligence/intelligence.api";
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
import {
  inventoryReport,
  inventoryCsv,
  stockProjection,
  stockStates,
  stockLabels,
  type StockRow,
} from "../inventory-report";
import s from "./inventory.module.css";

const headers = [
  "Product",
  "Status",
  "Stock",
  "Available",
  "Incoming",
  "Stockout in",
  "Reorder suggestion",
  "Reorder in",
  "Sales velocity",
];
export function InventoryScreen() {
  const { store } = useSession();
  const params = useSearchParams();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState(params.get("locationId") ?? "");
  const [filter, setFilter] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState("title");
  const [direction, setDirection] = useState(1);
  const inventory = useApiResource(
    store ? `inventory-report:${store.id}` : null,
    () =>
      inventoryReport((page) =>
        getInventoryAnalytics(store!.id, { page, limit: 100, days: 30 }),
      ),
  );
  const planning = useApiResource(
    store ? `inventory-planning:${store.id}` : null,
    () => getInventoryPlanningSettings(store!.id),
  );
  const locations = useShopifyResource<LocationRow[]>(
    store ? "/locations" : null,
  );
  const all = (inventory.data?.items ?? [])
    .map((row) => stockProjection(row, planning.data, location))
    .filter((row): row is StockRow => row != null);
  const tracked = all.filter((row) => row.tracked).length;
  const rows = all
    .filter(
      (row) =>
        (filter === "ALL" || row.state === filter) &&
        (status === "ALL" || row.product.status === status) &&
        `${row.product.title} ${row.variant.title} ${row.variant.sku ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "title")
        return direction * a.product.title.localeCompare(b.product.title);
      const av =
        a[
          sort as
            | "available"
            | "incoming"
            | "cover"
            | "reorderQuantity"
            | "reorderIn"
            | "velocity"
        ];
      const bv =
        b[
          sort as
            | "available"
            | "incoming"
            | "cover"
            | "reorderQuantity"
            | "reorderIn"
            | "velocity"
        ];
      if (av == null) return bv == null ? 0 : 1;
      if (bv == null) return -1;
      return direction * (av - bv);
    });
  const pages = Math.max(1, Math.ceil(rows.length / 25));
  const activePage = Math.min(page, pages);
  const number = (value: number | null) =>
    value == null ? "—" : formatNumber(value);
  const dateIn = (days: number | null) =>
    days == null
      ? null
      : new Date(Date.now() + Math.max(0, days) * 86400000).toLocaleDateString(
          undefined,
          {
            month: "short",
            day: "numeric",
            timeZone: store?.ianaTimezone ?? "UTC",
          },
        );
  function exportCsv() {
    const url = URL.createObjectURL(
      new Blob(["\ufeff", inventoryCsv(rows)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "metrico-inventory.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  function changeSort(key: string) {
    setDirection(sort === key ? -direction : 1);
    setSort(key);
    setPage(1);
  }
  if (!store) return null;
  return (
    <WorkspacePage
      title="Inventory"
      description="Stock levels, sales pace and when to reorder."
      className={s.page}
      actions={
        <button
          className="secondary-button"
          disabled={inventory.loading}
          onClick={() => {
            void inventory.reload();
            void planning.reload();
            void locations.reload();
          }}
        >
          Refresh stock
        </button>
      }
    >
      <div className={s.summary} aria-label="Inventory stock summary">
        {stockStates.map((state) => {
          const count = all.filter((row) => row.state === state).length;
          const ratio = tracked ? (count / tracked) * 100 : 0;
          return (
            <button
              key={state}
              type="button"
              data-stock={state}
              className={`${s.summaryCard} ${filter === state ? s.selected : ""}`}
              aria-pressed={filter === state}
              onClick={() => {
                setFilter(filter === state ? "ALL" : state);
                setPage(1);
              }}
            >
              <span>{stockLabels[state]}</span>
              <div>
                <strong>{!inventory.data ? "—" : formatNumber(count)}</strong>
                <small>
                  {inventory.data
                    ? `${ratio.toFixed(1)}% of tracked variants`
                    : "Loading stock…"}
                </small>
              </div>
              <progress
                value={count}
                max={Math.max(1, tracked)}
                aria-label={`${stockLabels[state]} share`}
              />
            </button>
          );
        })}
      </div>
      <ReportPanel title="Stock" className={s.stockPanel}>
        <div className={s.toolbar}>
          <input
            type="search"
            aria-label="Search inventory"
            placeholder="Search products, variants or SKUs"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Product status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select
            aria-label="Location"
            value={location}
            onChange={(event) => {
              setLocation(event.target.value);
              setPage(1);
            }}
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
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All stock</option>
            {[...stockStates, "untracked" as const].map((state) => (
              <option key={state} value={state}>
                {stockLabels[state]}
              </option>
            ))}
          </select>
          <button
            className="primary-button"
            disabled={!rows.length || inventory.loading}
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
        <div className={s.context}>
          <span>
            {formatNumber(rows.length)} variants ·{" "}
            {location ? "Selected location" : "All locations"} · Last 30 days
            {planning.data
              ? ` · ${planning.data.inventoryRestockLeadTimeDays}-day restock lead time`
              : ""}
          </span>
          {query || location || filter !== "ALL" || status !== "ALL" ? (
            <button
              className="text-action"
              onClick={() => {
                setQuery("");
                setLocation("");
                setFilter("ALL");
                setStatus("ALL");
                setPage(1);
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
        {inventory.error ? (
          <StatePanel
            tone="error"
            title="Inventory could not be loaded."
            description={inventory.error}
            action={
              <button
                className="secondary-button"
                onClick={() => void inventory.reload()}
              >
                Retry
              </button>
            }
          />
        ) : inventory.loading && !inventory.data ? (
          <p className="report-empty" role="status">
            Loading inventory…
          </p>
        ) : (
          <div className="report-table-wrap">
            <table className={`report-table ${s.table}`}>
              <thead>
                <tr>
                  {headers.map((header, i) => {
                    const key = [
                      "title",
                      "",
                      "",
                      "available",
                      "incoming",
                      "cover",
                      "reorderQuantity",
                      "reorderIn",
                      "velocity",
                    ][i];
                    return (
                      <th
                        key={header}
                        className={i > 2 ? "num" : ""}
                        aria-sort={
                          key && sort === key
                            ? direction === 1
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                        title={
                          header === "Reorder suggestion"
                            ? "Estimated units to cover 30 days or supplier lead time, whichever is longer, after available and incoming stock."
                            : header === "Sales velocity"
                              ? "Average net units sold per day over the last 30 days. Location-level sales are unavailable."
                              : undefined
                        }
                      >
                        {key ? (
                          <button type="button" onClick={() => changeSort(key)}>
                            {header}
                            <span aria-hidden="true">
                              {sort === key
                                ? direction === 1
                                  ? " ↑"
                                  : " ↓"
                                : " ↕"}
                            </span>
                          </button>
                        ) : (
                          header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice((activePage - 1) * 25, activePage * 25)
                  .map((row) => (
                    <tr key={row.inventoryItemId}>
                      <td>
                        <Link href={`/app/products/classic/${row.product.id}`}>
                          <ProductIdentity
                            productId={row.product.id}
                            title={row.product.title}
                            imageUrl={row.product.imageUrl}
                          />
                        </Link>
                        <small className={s.variant}>
                          {[
                            row.variant.title === "Default Title"
                              ? null
                              : row.variant.title,
                            row.variant.sku,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Default variant"}
                        </small>
                      </td>
                      <td>
                        <StatusBadge status={row.product.status || "UNKNOWN"} />
                      </td>
                      <td>
                        <span className={s.badge} data-stock={row.state}>
                          {stockLabels[row.state]}
                        </span>
                      </td>
                      <td className="num">
                        <strong>
                          {row.tracked ? number(row.available) : "—"}
                        </strong>
                      </td>
                      <td className="num">
                        {row.tracked ? number(row.incoming) : "—"}
                      </td>
                      <td className="num">
                        {row.cover == null ? (
                          "—"
                        ) : (
                          <>
                            <span
                              className={s.badge}
                              data-stock={
                                row.cover <=
                                (planning.data?.inventoryRestockLeadTimeDays ??
                                  0)
                                  ? "urgent"
                                  : "neutral"
                              }
                            >
                              {Math.floor(row.cover)}{" "}
                              {Math.floor(row.cover) === 1 ? "day" : "days"}
                            </span>
                            <small>{dateIn(row.cover)}</small>
                          </>
                        )}
                      </td>
                      <td className="num">
                        {row.reorderQuantity == null
                          ? "—"
                          : `${number(row.reorderQuantity)} units`}
                      </td>
                      <td className="num">
                        {row.reorderIn == null ? (
                          "—"
                        ) : row.reorderIn === 0 ? (
                          <span className={s.badge} data-stock="urgent">
                            Order now
                          </span>
                        ) : (
                          <>
                            {number(row.reorderIn)} days
                            <small>{dateIn(row.reorderIn)}</small>
                          </>
                        )}
                      </td>
                      <td className="num">
                        {row.velocity == null
                          ? "—"
                          : `${row.velocity.toLocaleString(undefined, { maximumFractionDigits: 2 })}/day`}
                      </td>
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
            page={activePage}
            pages={pages}
            total={rows.length}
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

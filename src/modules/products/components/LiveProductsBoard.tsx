"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, DataTable, EmptyState, ProductCell, StatusDot, type Column } from "@/shared/design-system";
import { CompareBars, FilterChips, MetricCard, TabbedCard, type Metric } from "@/shared/design-system/kit";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { guardMoney } from "@/shared/lib/money-access";
import { searchProducts, type ProductChoice } from "@/modules/settings/costs-products.api";
import { getDiscounts, getProductList, type DiscountSummary, type ProductFilterKey, type ProductList, type ProductListItem, type ProductSortKey } from "../products-list.api";

const CHIPS: { id: ProductFilterKey; label: string }[] = [{ id: "ALL", label: "All" }, { id: "SELLING", label: "Selling" }, { id: "STALLED", label: "Stalled" }, { id: "LOW_STOCK", label: "Low or out of stock" }, { id: "HIGH_RETURN_RATE", label: "High return rate" }];
const SORTS: { id: ProductSortKey; label: string }[] = [{ id: "REVENUE", label: "Revenue" }, { id: "CONTRIBUTION", label: "Profit" }, { id: "MARGIN_HIGH", label: "Highest margin" }, { id: "MARGIN_LOW", label: "Lowest margin" }];
const n0 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const BREAK_EVEN_WHY: Record<string, string> = { COST_OR_REVENUE_UNKNOWN: "Needs a cost for every unit sold", NO_POSITIVE_CONTRIBUTION: "This product does not cover its costs", NOT_AVAILABLE: "Not available yet" };

/** A product that sold nothing in the dates: its sales are really 0, what needs a sale to be worked out (margin, return rate) is not, and its stock is read where the server has it. */
export const NO_SALES = "NO_SALES" as const;
function noSales(c: ProductChoice): ProductListItem {
  return {
    rank: 0, product: { id: c.id, title: c.title, status: c.status ?? null },
    current: { orderCount: 0, soldUnits: 0, refundedUnits: 0, netUnits: 0, productRevenue: 0, refunds: 0, netProductRevenue: 0, cogs: 0, costCoverage: null, contributionBeforeAds: 0, marginPct: null },
    tags: [NO_SALES] as unknown as ProductListItem["tags"],
    returnRate: { value: null, basis: "SHOPIFY_REFUNDS", unitsSold: 0, unitsRefunded: 0 },
    breakEvenRoas: { value: null, reason: "NOT_AVAILABLE" },
    stock: { state: "UNKNOWN", reason: "NOT_AVAILABLE", available: null, daysOfCover: null, atRisk: false },
  };
}

/** Status dot and words for a product: the worst thing about it first. */
export function statusOf(tags: ProductListItem["tags"]): { tone: "success" | "warning" | "danger" | "neutral"; text: string } {
  if ((tags as string[]).includes(NO_SALES)) return { tone: "neutral", text: "No sales in this period" };
  if (tags.includes("OUT_OF_STOCK")) return { tone: "danger", text: "Out of stock" };
  if (tags.includes("LOW_STOCK")) return { tone: "danger", text: "Low stock" };
  if (tags.includes("HIGH_RETURN_RATE")) return { tone: "warning", text: "High return rate" };
  if (tags.includes("STALLED")) return { tone: "neutral", text: "Stalled" };
  return { tone: "success", text: "Selling" };
}

/* The Products list on real data (AHM-310): filter chips with the server's counts, rank by, status, return rate, break-even ROAS and stock. A missing cost is an Add cost link,
   a figure the server could not work out is Unknown with the reason, never 0. The counts are the server's, so each chip matches its rows. */
export function LiveProductsExplorer({ storeId, currency, onOpen }: { storeId: string; currency: string; onOpen: (productId: string) => void }) {
  const { filters } = useSharedFilters();
  const [filter, setFilter] = useState<ProductFilterKey>("ALL");
  const [sort, setSort] = useState<ProductSortKey>("REVENUE");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<ProductList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getProductList(storeId, { from: filters.from, to: filters.to, sort, filter })
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the product list."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, sort, filter, n]);
  const cur = data?.currency ?? currency;
  const money = useMemo(() => guardMoney((v: number) => `${cur} ${Math.round(v).toLocaleString("en-US")}`), [cur]);
  // Products that sold nothing in these dates are still products. The server lists them (includeCatalog); the catalog below only fills in any it did not return, e.g. before it was deployed.
  const [catalog, setCatalog] = useState<ProductChoice[]>([]);
  useEffect(() => { let off = false; searchProducts(storeId, "", 100).then((c) => { if (!off) setCatalog(c); }, () => { if (!off) setCatalog([]); }); return () => { off = true; }; }, [storeId]);
  // Which products sold: read when the list is unfiltered, so the count of products that did not stays right while a filter is on.
  const [soldIds, setSoldIds] = useState<Set<string>>(new Set());
  useEffect(() => { if (filter === "ALL" && data) setSoldIds(new Set(data.items.map((i) => i.product.id))); }, [filter, data]);
  const unsoldProducts = catalog.filter((c) => !soldIds.has(c.id));
  const unsold: ProductListItem[] = filter === "ALL" && data ? unsoldProducts.map((c) => noSales(c)) : [];
  const rows = [...(data?.items ?? []), ...unsold].filter((i) => i.product.title.toLowerCase().includes(query.trim().toLowerCase()));
  const unknown = (why?: string) => <span className="mx-unknown" data-value-state="unknown" title={why}>Unknown</span>;
  const columns: Column<ProductListItem>[] = [
    { key: "t", header: "Product", render: (i) => <button type="button" className="mx-link-button" aria-label={`Open ${i.product.title}`} onClick={() => onOpen(i.product.id)}><ProductCell productId={i.product.id} title={i.product.title} /></button> },
    { key: "u", header: "Units", align: "end", render: (i) => n0(i.current.soldUnits) },
    { key: "n", header: "Net revenue", align: "end", render: (i) => (i.current.netProductRevenue === null ? unknown() : money(i.current.netProductRevenue)) },
    { key: "c", header: "COGS", align: "end", render: (i) => (i.current.cogs === null ? unknown("Needs a cost for every unit sold") : money(i.current.cogs)) },
    { key: "rf", header: "Returns", align: "end", render: (i) => (i.current.refunds === null ? unknown() : i.current.refunds === 0 ? <span className="mx-note">—</span> : money(i.current.refunds)) },
    { key: "k", header: "Profit", align: "end", render: (i) => (i.current.contributionBeforeAds === null ? <span>{unknown("Needs a cost for every unit sold")} <Link className="mx-card-link" href="/app/settings?tab=costs">Add cost</Link></span> : money(i.current.contributionBeforeAds)) },
    { key: "m", header: "Margin", align: "end", render: (i) => (i.current.marginPct === null ? unknown() : pct1(i.current.marginPct)) },
    { key: "s", header: "Status", render: (i) => { const s = statusOf(i.tags); return <span className="mx-status" data-status={s.tone}><StatusDot tone={s.tone} /> {s.text}</span>; } },
    ...([
      { key: "r", header: "Return rate", align: "end" as const, render: (i: ProductListItem) => (i.returnRate.value === null ? unknown("Nothing sold") : <span data-testid={`return-rate-${i.product.id}`}>{pct1(i.returnRate.value)}</span>) },
      { key: "b", header: "B/E ROAS", align: "end" as const, render: (i: ProductListItem) => (i.breakEvenRoas.value === null ? unknown(BREAK_EVEN_WHY[i.breakEvenRoas.reason ?? ""] ?? undefined) : <span data-testid={`break-even-${i.product.id}`}>{i.breakEvenRoas.value.toFixed(2)}x</span>) },
      { key: "st", header: "Stock now", align: "end" as const, render: (i: ProductListItem) => (i.stock.state === "UNKNOWN" || i.stock.available === null ? unknown(i.stock.reason ?? undefined) : <span>{n0(i.stock.available)}{i.stock.daysOfCover !== null ? <span className="mx-note"> · {n0(i.stock.daysOfCover)} days</span> : null}</span>) },
    ]),
  ];
  return (
    <div className="mx-stack" data-testid="products-explorer-live">
      {error ? <EmptyState title="Could not load the product list" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} /> : !data ? <EmptyState title="Loading…" /> : (
        <>
          <div className="mx-row mx-explorer-bar">
            <label className="mx-note" style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>Rank by
              <select aria-label="Rank by" value={sort} onChange={(e) => setSort(e.target.value as ProductSortKey)}>{SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
            </label>
            <input type="search" aria-label="Search products" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <FilterChips ariaLabel="Product filters" value={filter} onChange={(id) => setFilter(id as ProductFilterKey)} chips={CHIPS.map((c) => ({ id: c.id, label: c.label, count: c.id === "ALL" && data.ranking.chips.ALL !== undefined ? data.ranking.chips.ALL + unsoldProducts.length : data.ranking.chips[c.id] ?? null }))} />
          <Card title="Product explorer" padded={false}>
            <DataTable caption="Product explorer" rows={rows} rowKey={(i) => i.product.id} columns={columns} empty={<EmptyState title="No products match" description="Try another filter or search." />} />
          </Card>
          {data.ranking.storeReturnRate !== null ? <p className="mx-note" style={{ margin: 0 }} data-testid="store-return-rate">Store return rate {pct1(data.ranking.storeReturnRate)}, from Shopify refunds. A product is marked high when it is well above it.</p> : null}
        </>
      )}
    </div>
  );
}

const asMetric = (value: number | null): Metric => ({ value, knownValue: null, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: [], coverage: null });

/* Discounts on real data (AHM-309): what they cost, margin with and without one, and whether first-time discount buyers come back. Money and aggregates only; a group with too few
   buyers says so and shows no rate. */
export function LiveDiscounts({ storeId, currency }: { storeId: string; currency: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<DiscountSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getDiscounts(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) { setData(d); setError(null); } })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load discounts."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, n]);
  const money = useMemo(() => guardMoney((v: number) => `${currency} ${Math.round(v).toLocaleString("en-US")}`), [currency]);
  if (error) return <Card title="Discounts" money><EmptyState title="Could not load discounts" description={error} action={<Button onClick={() => setN(n + 1)}>Try again</Button>} /></Card>;
  if (!data) return <Card title="Discounts" money><p className="mx-note">Loading…</p></Card>;
  const given = data.discountGiven;
  const buyers = (label: string, b: DiscountSummary["firstTimeBuyers"]["withDiscount"]) => (
    <li key={label}><span>{label}</span> <strong>{n0(b.firstTimeBuyers)}</strong> <span className="mx-note">first-time buyers, {b.enoughToJudge && b.cameBackRate !== null ? `${pct1(b.cameBackRate * 100)} came back` : "too few to judge whether they came back"}</span></li>
  );
  return (
    <TabbedCard
      title="Discounts"
      param="discounts"
      money
      tabs={[
        {
          id: "cost", label: "Cost",
          content: (
            <div className="mx-tabbed-pad mx-stack" data-testid="live-discounts-cost">
              <div className="mx-grid mx-grid-2">
                <MetricCard comparison={false} label="Discounts given" metric={asMetric(given.amount)} format={money} money unknownReason={`Only ${n0(given.known)} of ${n0(given.total)} orders have a discount amount`} />
                <MetricCard comparison={false} label="Orders with a discount" metric={asMetric(data.orders.discountedShare === null ? null : data.orders.discountedShare * 100)} format={pct1} />
              </div>
              <p className="mx-note" style={{ margin: 0 }}>{n0(data.orders.discounted)} of {n0(data.orders.total)} orders had a discount.</p>
            </div>
          ),
        },
        {
          id: "margin", label: "With vs without",
          content: (
            <div className="mx-tabbed-pad mx-stack" data-testid="live-discounts-margin">
              <CompareBars ariaLabel="Margin with and without a discount" format={pct1} rows={[{ key: "with", label: "Margin on discounted orders", metric: asMetric(data.margin.discounted.pct) }, { key: "without", label: "Margin without a discount", metric: asMetric(data.margin.fullPrice.pct) }]} />
              <p className="mx-note" style={{ margin: 0 }}>Counted on {n0(data.margin.discounted.known)} of {n0(data.margin.discounted.total)} discounted orders and {n0(data.margin.fullPrice.known)} of {n0(data.margin.fullPrice.total)} full-price orders where cost and revenue are known.</p>
            </div>
          ),
        },
        {
          id: "buyers", label: "Discount buyers",
          content: (
            <div className="mx-tabbed-pad mx-stack" data-testid="live-discounts-buyers">
              <ul className="mx-plain">{buyers("With a discount", data.firstTimeBuyers.withDiscount)}{buyers("Without a discount", data.firstTimeBuyers.fullPrice)}</ul>
              {data.topCodes.length ? (
                <ol className="mx-plain" aria-label="Top discount codes">
                  {data.topCodes.map((c) => <li key={c.code} data-code={c.code}><strong>{c.code}</strong> <span className="mx-note">{n0(c.orders)} orders{c.margin.pct !== null ? `, margin ${pct1(c.margin.pct)}` : ""}</span></li>)}
                </ol>
              ) : <p className="mx-note" style={{ margin: 0 }}>No code has enough orders to judge yet.</p>}
            </div>
          ),
        },
      ]}
    />
  );
}


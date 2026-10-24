"use client";

import "@/shared/styles/merchant-pages.css";
import { MerchantBars } from "@/shared/components/analytics/MerchantCharts";

import { useDemoData } from "@/modules/demo/DemoDataContext";
import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import { usePathname, useSearchParams } from "next/navigation";
import { AnalyticsSectionNav } from "./AnalyticsSectionNav";
import { AnalyticsPeriodSelect, analyticsPeriodFromSearchParams, type AnalyticsPeriodSelection } from "@/shared/components/analytics/AnalyticsPeriodSelect";
import Link from "next/link";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { api } from "@/shared/lib/api";
import type {
  CommerceSnapshot,
  Finding,
  ProductAnalysis,
  VariantAnalysis,
} from "../commerce-analysis.types";
import "@/modules/analytics/analysis-panels.css";

export type CommerceAnalysisView =
  | "findings"
  | "products"
  | "inventory"
  | "sales"
  | "refunds"
  | "discounts"
  | "opportunities"
  | "briefs"
  | "quality";
const views: Record<CommerceAnalysisView, { title: string; description: string }> = {
  findings: {
    title: "Needs attention",
    description:
      "Specific observations from your Shopify data, with a practical next check.",
  },
  products: {
    title: "Product health",
    description: "Sales, availability, discounts and refunds in one place.",
  },
  inventory: {
    title: "Availability & runway",
    description:
      "Availability gaps, stock runway and slow movement. No supplier setup required.",
  },
  sales: {
    title: "Sales changes",
    description:
      "Which products account for the movement in net product sales.",
  },
  refunds: {
    title: "Refund pressure",
    description:
      "Compare equally aged sales cohorts, with 30 days for refunds to appear.",
  },
  discounts: {
    title: "Discount analysis",
    description:
      "Allocated discounts and realized product sales. Profit impact is not inferred.",
  },
  opportunities: {
    title: "Bought together",
    description: "Basket associations worth testing as a bundle or cross-sell.",
  },
  briefs: {
    title: "Your weekly business brief",
    description:
      "Period-labelled summaries generated automatically from Shopify evidence.",
  },
  quality: {
    title: "Commerce data coverage",
    description:
      "Automatic readiness checks for synchronized orders, inventory and history.",
  },
};
const percent = (v: number | null) =>
  v === null
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(v);
const signed = (v: number, money: (v: number) => string) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${money(Math.abs(v))}`;
const pageSize = 25;

export function CommerceAnalysisPanel({
  view = "sales",
  productId,
  embedded = false,
  selectedPeriod,
}: {
  view?: CommerceAnalysisView;
  productId?: string;
  embedded?: boolean;
  selectedPeriod?: AnalyticsPeriodSelection;
}) {
  const { mode } = useDemoData();
  const { store } = useSession();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [localPeriod, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, store?.ianaTimezone ?? "UTC"));
  useEffect(() => {
    setPeriod(analyticsPeriodFromSearchParams(searchParams, store?.ianaTimezone ?? "UTC"));
  }, [searchParams, store?.ianaTimezone]);
  const period = selectedPeriod ?? localPeriod;
  const rangeQuery = new URLSearchParams({ from: period.range.from!, to: period.range.to! }).toString();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("ALL");
  const [state, setState] = useState("OPEN");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const resource = useStoreResource<CommerceSnapshot>(
    `/commerce/snapshot?${rangeQuery}`,
  );
  const briefs = useStoreResource<{
    items: {
      id: string;
      week: string;
      generatedAt: string;
      snapshot: CommerceSnapshot;
    }[];
  }>(view === "briefs" ? "/commerce/briefs" : null);
  const data = resource.data;
  const reload = resource.reload;
  useEffect(() => {
    if (!store?.id) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [store?.id, reload]);
  const money = (value: number) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: data?.currency ?? "USD",
      maximumFractionDigits: 2,
    }).format(value);
  const products = useMemo(
    () =>
      (data?.products ?? []).filter(
        (p) =>
          (!productId || p.id === productId) &&
          p.title.toLowerCase().includes(search.toLowerCase()),
      ),
    [data, search, productId],
  );
  const variants = useMemo(
    () =>
      (data?.variants ?? [])
        .filter(
          (v) =>
            (!productId || v.productId === productId) &&
            `${v.productTitle} ${v.title}`
              .toLowerCase()
              .includes(search.toLowerCase()),
        )
        .filter(
          (v) =>
            category === "ALL" ||
            (category === "GAPS" &&
              v.coverage === "FRESH" &&
              !v.backorders &&
              v.available !== null &&
              v.available <= 0) ||
            (category === "RUNWAY" &&
              v.daysCover !== null &&
              v.daysCover > 0 &&
              v.daysCover < 14) ||
            (category === "SLOW" && v.slow),
        ),
    [data, search, category, productId],
  );
  const findings = (data?.findings ?? []).filter(
    (f) =>
      (!productId || f.productId === productId) &&
      (category === "ALL" || f.category === category) &&
      (state === "ALL" || (f.state ?? "OPEN") === state),
  );
  const identity = views[view];

  async function refresh() {
    if (!store || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await api(
        `/v1/stores/${store.id}/commerce/snapshot?${rangeQuery}&fresh=true`,
      );
      await resource.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Analysis could not be refreshed.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function changeState(key: string, next: string) {
    if (!store || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await api(`/v1/stores/${store.id}/commerce/findings`, {
        method: "PATCH",
        body: JSON.stringify({ key, state: next }),
      });
      await resource.reload();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Finding could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }
  const tools = (
    <div className="filter-bar analysis-controls">
      {!selectedPeriod ? <AnalyticsPeriodSelect value={period} timeZone={store?.ianaTimezone ?? "UTC"} disabled={busy || resource.loading} onChange={next => { setPeriod(next); setPage(0); }} /> : null}
      <button
        className="secondary-button"
        onClick={() => void refresh()}
        disabled={busy || resource.loading}
      >
        {busy ? "Updating…" : "Refresh analysis"}
      </button>
    </div>
  );
  const pager = (count: number) => (
    <div className="table-pagination">
      <span>
        {count === 0
          ? "0"
          : `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, count)}`}{" "}
        of {count}
      </span>
      <button
        className="secondary-button"
        disabled={page === 0}
        onClick={() => setPage((p) => p - 1)}
      >
        Previous
      </button>
      <button
        className="secondary-button"
        disabled={(page + 1) * pageSize >= count}
        onClick={() => setPage((p) => p + 1)}
      >
        Next
      </button>
    </div>
  );
  const searchBox = (
    <label className="analysis-search">
      Search products
      <input
        type="search"
        value={search}
        placeholder="Product or variant name"
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
      />
    </label>
  );
  const summary = data ? (
    <div className="v3-metric-grid">
      <Metric
        title="Net product sales"
        value={
          data.readiness.complete ? money(data.current.net) : "Awaiting data"
        }
        detail={`${signed(data.change, money)} vs previous period`}
      />
      <Metric
        title="Paid orders"
        value={
          data.readiness.complete
            ? String(data.current.orders)
            : "Awaiting data"
        }
        detail={`${data.unpaidOrders} unpaid orders excluded`}
      />
      <Metric
        title="Product refunds"
        value={
          data.readiness.complete
            ? money(data.current.refunds)
            : "Awaiting data"
        }
        detail="Attributed to the original sale cohort"
      />
      <Metric
        title="Discount intensity"
        value={percent(
          data.current.gross > 0
            ? data.current.discounts / data.current.gross
            : null,
        )}
        detail={`${money(data.current.discounts)} allocated discounts`}
      />
    </div>
  ) : null;
  const productTable = (
    <section className="v1-data-surface analysis-card">
      <div className="v1-data-toolbar">
        <div>
          <span>Shopify product sales</span>
          <h2>
            {productId
              ? (products[0]?.title ?? "Product detail")
              : "What changed by product"}
          </h2>
        </div>
        {searchBox}
      </div>
      <div className="table-wrap">
        <table className="premium-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Net sales</th>
              <th>Previous</th>
              <th>Change</th>
              <th>Net units</th>
              <th>Discounts</th>
              <th>Refunds</th>
            </tr>
          </thead>
          <tbody>
            {products.slice(page * pageSize, (page + 1) * pageSize).map((p) => (
              <ProductRow key={p.id} product={p} money={money} />
            ))}
          </tbody>
        </table>
      </div>
      {products.length === 0 ? (
        <Empty
          title="No matching products"
          detail="Product rows appear after qualifying Shopify orders synchronize. Try another search or period."
        />
      ) : (
        pager(products.length)
      )}
      <p className="analysis-note">
        Product sales exclude shipping and tax. Late refunds can update a sale
        cohort. Unit and realized-price/mix effects are accounting explanations,
        not causes.
      </p>
    </section>
  );
  const variantTable = (
    <section className="v1-data-surface analysis-card merchant-inventory">
      <div className="merchant-stats" aria-label="Inventory priorities">
        <div><span>Out of stock</span><strong>{data?.variants.filter(v => v.coverage === "FRESH" && v.available !== null && v.available <= 0).length ?? "—"}</strong><small>Variants with fresh stock data</small></div>
        <div><span>Running low</span><strong>{data?.variants.filter(v => v.daysCover !== null && v.daysCover > 0 && v.daysCover <= 14).length ?? "—"}</strong><small>14 days of stock or fewer</small></div>
        <div><span>Slow moving</span><strong>{data?.variants.filter(v => v.slow).length ?? "—"}</strong><small>Based on observed sales</small></div>
      </div>
      <MerchantBars title="Available stock by variant" note="Shopify stock balances for variants in this analysis. These are current quantities, not a forecast." points={[...(data?.variants ?? [])].filter(v => v.available !== null).sort((a,b) => (a.available ?? 0) - (b.available ?? 0)).slice(0,8).map(v => ({ label: `${v.productTitle} · ${v.title}`, value: v.available! }))} />
      <div className="v1-data-toolbar">
        <div>
          <span>Observed Shopify inventory</span>
          <h2>Stock to review</h2>
        </div>
        {searchBox}
      </div>
      <div className="analysis-filters" aria-label="Inventory filter">
        {[
          ["ALL", "All variants"],
          ["GAPS", "Out of stock"],
          ["RUNWAY", "Running low"],
          ["SLOW", "Slow movement"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-pressed={category === id}
            onClick={() => {
              setCategory(id);
              setPage(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="table-wrap">
        <table className="premium-table">
          <thead>
            <tr>
              <th>Product / variant</th>
              <th>Available</th>
              <th>Sold / 28 days</th>
              <th>Days of stock</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {variants.slice(page * pageSize, (page + 1) * pageSize).map((v) => (
              <VariantRow key={v.id} variant={v} />
            ))}
          </tbody>
        </table>
      </div>
      {variants.length === 0 ? (
        <Empty
          title="No matching variants"
          detail="Inventory requires tracked stock at online-fulfilling Shopify locations. Missing evidence is not zero stock."
        />
      ) : (
        pager(variants.length)
      )}
      <p className="analysis-note">
        Runway uses recent observed sales rates, not supplier lead times.
        Untracked stock, backorders, stale balances and sparse sales do not
        receive a runway estimate. Slow movement requires observations on at
        least 28 days.
      </p>
    </section>
  );

  return (
    <div className={embedded ? "analysis-page analysis-embedded" : "feature-page analysis-page commerce-table-page merchant-page"}>
      {productId ? (
        <p>
          <Link
            href={`/app/products/${encodeURIComponent(productId)}`}
          >
            Product economics & detailed analytics →
          </Link>
        </p>
      ) : null}
      {embedded ? <div className="v1-data-toolbar"><div><span>Automatic Shopify analysis</span><h2>{identity.title}</h2><p>{identity.description}</p></div>{tools}</div> : <PageHeader eyebrow="Shopify analysis" title={identity.title} description={identity.description} actions={tools} />}
      {!embedded && pathname.startsWith("/app/analytics") ? <AnalyticsSectionNav period={period} /> : null}
      {message ? (
        <div className="state-panel" role="alert">
          {message}
        </div>
      ) : null}
      {resource.error ? (
        <Empty
          title="We couldn’t read the analysis"
          detail={resource.error}
          action={
            <button
              className="secondary-button"
              onClick={() => void resource.reload()}
            >
              Try again
            </button>
          }
        />
      ) : null}
      {!data && resource.loading ? (
        <section
          className="commerce-skeleton"
          role="status"
          aria-label="Loading store analysis"
        >
          <div />
          <div />
          <div />
          <p>Reading your Shopify evidence…</p>
        </section>
      ) : null}
      {!store ? (
        <Empty
          title="Open your Shopify store"
          detail="Install or open Metrico through Shopify to start automatic synchronization."
          action={<Link href="/install">Open in Shopify</Link>}
        />
      ) : null}
      {data ? (
        <>
          <div className="analysis-period">
            <span>
              {data.window.from} — {data.window.to}
            </span>
            <span>
              vs {data.window.previousFrom} — {data.window.previousTo}
            </span>
            <span>
              {data.currency} · {data.timezone}
            </span>
          </div>
          {!data.readiness.complete ? (
            <div className="state-panel" role="status">
              <strong>Findings are waiting for complete evidence.</strong>
              <p>{data.readiness.reason}</p>
              <Link href="/app/integrations">
                Review Shopify synchronization
              </Link>
            </div>
          ) : null}
          {view === "sales" ||
          view === "products" ||
          view === "discounts"
            ? summary
            : null}
          {view === "findings" ? (
            <>
              <div className="filter-bar analysis-controls">
                <label>
                  Category
                  <select
                    aria-label="Finding category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {[
                      "ALL",
                      "SALES",
                      "AVAILABILITY",
                      "REFUNDS",
                      "DISCOUNTS",
                      "BUNDLES",
                      "INVENTORY",
                    ].map((v) => (
                      <option key={v} value={v}>
                        {v === "ALL" ? "All categories" : v.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status
                  <select
                    aria-label="Finding status"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  >
                    {["ALL", "OPEN", "REVIEWED", "DISMISSED", "RESOLVED"].map(
                      (v) => (
                        <option key={v} value={v}>
                          {v.toLowerCase()}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </div>
              <div className="commerce-findings">
                {findings.map((f) => (
                  <FindingCard
                    key={f.key}
                    finding={f}
                    disabled={mode === "demo" || busy || (store?.role !== "OWNER" && store?.role !== "ADMIN")}
                    onState={(next) => void changeState(f.key, next)}
                  />
                ))}
              </div>
              {!findings.length ? (
                <Empty
                  title="No findings in this view"
                  detail="Try another category or review state. Findings require complete evidence and enough observations to cross a meaningful threshold."
                />
              ) : null}
            </>
          ) : null}
          {view === "products" || view === "sales" || view === "discounts"
            ? productTable
            : null}
          {view === "inventory" || productId ? variantTable : null}
          {view === "refunds" ? (
            <section className="v1-data-surface analysis-card">
              <div className="v1-data-toolbar">
                <div>
                  <span>Matched 30-day follow-up</span>
                  <h2>Product refund cohorts</h2>
                </div>
              </div>
              <p>
                {data.refundActivity
                  ? `${money(data.refundActivity.currentAmount)} in product-line refunds were recorded during the selected period (${data.refundActivity.currentUnits} units), separately from the sale-cohort values above.`
                  : "Recent refund activity will appear after the next evaluation."}
              </p>
              <p>
                Recent cohort: orders sold 30–59 days ago. Earlier cohort: 60–89
                days ago. Both count unit refunds within 30 days of sale.
              </p>
              <div className="table-wrap">
                <table className="premium-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Recent sold units</th>
                      <th>Recent refunded units</th>
                      <th>Recent rate</th>
                      <th>Earlier rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.refundCohorts
                      .slice(page * pageSize, (page + 1) * pageSize)
                      .map((c) => (
                        <tr key={`${c.productId}:${c.variantId ?? "product"}`}>
                          <td>{c.title}</td>
                          <td>{c.currentUnits}</td>
                          <td>{c.currentRefunded}</td>
                          <td>{percent(c.currentRate)}</td>
                          <td>{percent(c.previousRate)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {data.refundCohorts.length ? (
                pager(data.refundCohorts.length)
              ) : (
                <Empty
                  title="Mature refund cohorts are not available yet"
                  detail="This comparison needs complete order access covering 90 days. Recent orders need time for refunds to appear; missing history is not a zero refund rate."
                />
              )}
              <p className="analysis-note">
                Refunds do not establish physical returns or a product defect.
                Shipping-only refunds are not product-unit refunds.
              </p>
            </section>
          ) : null}
          {view === "opportunities" ? (
            <section className="v1-data-surface analysis-card">
              <div className="v1-data-toolbar">
                <div>
                  <span>Observed basket associations</span>
                  <h2>Worth testing together</h2>
                </div>
              </div>
              <div className="commerce-pairs">
                {data.pairs.map((p) => (
                  <article key={`${p.a}:${p.b}`}>
                    <span>
                      {p.orders} shared orders / {p.baskets} qualifying baskets
                    </span>
                    <h3>
                      {p.aTitle}
                      <br />
                      <span>with</span> {p.bTitle}
                    </h3>
                    <dl>
                      <div>
                        <dt>Lift</dt>
                        <dd>{p.lift.toFixed(2)}×</dd>
                      </div>
                      <div>
                        <dt>Also bought B, given A</dt>
                        <dd>{percent(p.confidence)}</dd>
                      </div>
                    </dl>
                    <Link href={`/app/products/${p.a}`}>Inspect product →</Link>
                  </article>
                ))}
              </div>
              {!data.pairs.length ? (
                <Empty
                  title="No sufficiently supported pairs yet"
                  detail="A suggestion requires at least 100 qualifying baskets, 10 shared orders, lift of 1.5 or more and products currently available for sale."
                />
              ) : null}
              <p className="analysis-note">
                {data.basketCoverage.orders} qualifying orders analyzed;{" "}
                {data.basketCoverage.skippedLargeBaskets} baskets over 50
                products excluded. Associations do not guarantee extra sales.
                Metrico does not create bundles or change prices.
              </p>
            </section>
          ) : null}
          {view === "briefs" ? (
            <section className="v1-data-surface analysis-card commerce-briefs-section">
              <div className="v1-data-toolbar">
                <div><span>Store history</span><h2>Completed weekly briefs</h2><p>Shopify-grounded snapshots saved at the time each week was evaluated.</p></div>
                <span className="commerce-section-count">{briefs.data?.items.length ?? 0} completed</span>
              </div>
              {briefs.error ? <div className="commerce-inline-error" role="alert">{briefs.error} <button className="secondary-button" onClick={() => void briefs.reload()}>Retry</button></div> : null}
              {briefs.loading && !briefs.data ? <p role="status">Reading weekly briefs…</p> : null}
              <div className="commerce-brief-list">
                {briefs.data?.items.map((brief) => (
                  <details className="commerce-brief-card" key={brief.id}>
                    <summary className="commerce-brief-heading">
                      <span className="commerce-brief-date">Week of {brief.week}</span>
                      <strong className="commerce-brief-revenue">
                        {new Intl.NumberFormat("en", { style: "currency", currency: brief.snapshot.currency, maximumFractionDigits: 2 }).format(brief.snapshot.current.net)}
                      </strong>
                      <span className="commerce-brief-stat">{brief.snapshot.current.orders} paid orders</span>
                      <span className="commerce-brief-stat">{brief.snapshot.findings.length} findings</span>
                      <span className="commerce-brief-expand">Details</span>
                    </summary>
                    <div className="commerce-brief-body">
                      <p className="analysis-note">Sales period {brief.snapshot.window.from} – {brief.snapshot.window.to} · Captured {new Date(brief.generatedAt).toLocaleDateString()}.</p>
                      {brief.snapshot.findings.length ? (
                        <div className="commerce-brief-findings">
                          {brief.snapshot.findings.slice(0, 8).map((finding) => (
                            <article className="commerce-brief-finding" key={finding.key}>
                              <span>{finding.category.toLowerCase()}</span>
                              <strong>{finding.title}</strong>
                              <p>{finding.summary}</p>
                            </article>
                          ))}
                        </div>
                      ) : <p className="commerce-brief-empty">No findings crossed a supported threshold in this weekly snapshot.</p>}
                      <p className="analysis-note">Historical briefs do not change when later refunds arrive. Current inventory is not backdated.</p>
                    </div>
                  </details>
                ))}
              </div>
              {briefs.data && !briefs.data.items.length ? <Empty title="Your first weekly brief is being prepared" detail="Metrico saves the most recent completed week after a successful evaluation. No setup is needed." /> : null}
            </section>
          ) : null}
          {view === "quality" ? (
            <section className="v1-data-surface analysis-card commerce-coverage-section">
              <div className="v1-data-toolbar">
                <div><span>Shopify readiness</span><h2>Commerce data coverage</h2><p>What we can evaluate using synced Shopify orders and inventory.</p></div>
                <span className={data.readiness.complete ? "commerce-coverage-state ready" : "commerce-coverage-state limited"}>
                  {data.readiness.complete ? "Evaluation complete" : "Limited evidence"}
                </span>
              </div>
              <div className="commerce-coverage-stats" aria-label="Commerce evidence summary">
                <div><span>Orders evaluated</span><strong>{data.readiness.evaluatedOrders}</strong><small>Eligible orders in this analysis</small></div>
                <div><span>Variants checked</span><strong>{data.readiness.evaluatedVariants}</strong><small>Across the synced catalog</small></div>
                <div><span>Fresh stock balances</span><strong>{data.variants.filter((variant) => variant.coverage === "FRESH").length}</strong><small>Trusted for current inventory</small></div>
                <div><span>Unknown / stale stock</span><strong>{data.variants.filter((variant) => variant.coverage === "STALE" || variant.coverage === "UNKNOWN").length}</strong><small>Not silently treated as zero</small></div>
              </div>
              <div className="commerce-coverage-context">
                <div>
                  <span className="commerce-coverage-label">Order history available since</span>
                  <strong>{data.readiness.historyFrom ?? "Unknown"}</strong>
                  <p>This date limits how far back the analysis can reliably compare sales.</p>
                </div>
                <div>
                  <span className="commerce-coverage-label">Readiness notes</span>
                  {data.readiness.limitations.length ? <ul>{data.readiness.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul> : <p>There are no current coverage limitations for this evaluation.</p>}
                </div>
              </div>
              <section className="commerce-methodology">
                <h3>How we calculate these metrics</h3>
                <ul>{data.methodology.map((method) => <li key={method}>{method}</li>)}</ul>
              </section>
              <div className="commerce-coverage-footer">
                <p>Inventory quantities reflect observed Shopify balances; purchasing lead times and future demand are not assumed.</p>
                <Link className="secondary-button" href="/app/integrations">Review Shopify sync →</Link>
              </div>
            </section>
          ) : null}
          <footer className="commerce-footer">
            <span>
              Source: Shopify · Evaluated{" "}
              {new Date(data.generatedAt).toLocaleString()}
            </span>
            <Link href="/app/settings/data-quality">
              Coverage & methodology
            </Link>
            <span>Refreshes automatically; no manual business-data entry.</span>
          </footer>
        </>
      ) : null}
    </div>
  );
}

function Metric({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail: string;
}) {
  return <MetricCard label={title} value={value} detail={detail} />;
}
function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="commerce-empty">
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </section>
  );
}
function ProductRow({
  product: p,
  money,
}: {
  product: ProductAnalysis;
  money: (n: number) => string;
}) {
  return (
    <tr>
      <td>
        <Link href={`/app/products/${p.id}`}><ProductIdentity productId={p.id} title={p.title} /></Link>
        <small>
          Unit effect {signed(p.quantityEffect, money)} · Price/mix{" "}
          {signed(p.priceMixEffect, money)}
        </small>
      </td>
      <td>{money(p.current.net)}</td>
      <td>{money(p.comparison.net)}</td>
      <td>{signed(p.change, money)}</td>
      <td>{p.current.units}</td>
      <td>{money(p.current.discounts)}</td>
      <td>{money(p.current.refunds)}</td>
    </tr>
  );
}
function VariantRow({ variant: v }: { variant: VariantAnalysis }) {
  return (
    <tr>
      <td>
        <Link href={`/app/products/${v.productId}`}><ProductIdentity productId={v.productId} title={v.productTitle} /></Link>
        <small>
          {v.title}
          {v.backorders ? " · Continues selling without stock" : ""}
        </small>
      </td>
      <td>{v.available ?? "Unknown"}</td>
      <td>{v.sold28}</td>
      <td>{v.daysCover === null ? "Not enough evidence" : `${new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(v.daysCover)} days`}</td>
      <td>
        <span className="commerce-status">{v.coverage !== "FRESH" ? "Check stock data" : v.available !== null && v.available <= 0 ? "Out of stock" : v.daysCover !== null && v.daysCover <= 14 ? "Running low" : "Available"}</span>
        {v.slow ? <small>Slow movement</small> : null}
      </td>
    </tr>
  );
}
function FindingCard({
  finding: f,
  disabled,
  onState,
}: {
  finding: Finding & { state?: string };
  disabled: boolean;
  onState: (state: string) => void;
}) {
  return (
    <article className="commerce-finding-card">
      <div className="commerce-finding-top">
        <span className="commerce-finding-category">{f.category.toLowerCase()}</span>
        <span className={f.severity === "HIGH" ? "commerce-finding-priority high" : "commerce-finding-priority"}>
          {f.severity === "HIGH" ? "Priority" : "Review"} · {(f.state ?? "OPEN").toLowerCase()}
        </span>
      </div>
      <h2>{f.title}</h2>
      <p className="commerce-finding-summary">{f.summary}</p>
      <details className="commerce-evidence-toggle">
        <summary>Inspect evidence</summary>
        <dl className="commerce-evidence">
          {Object.entries(f.evidence).map(([key, value]) => (
            <div key={key}>
              <dt>{key.replace(/([A-Z])/g, " $1").toLowerCase()}</dt>
              <dd>
                {value === null
                  ? "Unknown"
                  : typeof value === "number"
                    ? new Intl.NumberFormat("en", {
                        maximumFractionDigits: 3,
                      }).format(value)
                    : value}
              </dd>
            </div>
          ))}
        </dl>
        <ul>
          {f.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </details>
      <div className="commerce-next">
        <strong>Next check</strong>
        <p>{f.action}</p>
      </div>
      <div className="commerce-finding-actions">
        {f.productId ? (
          <Link href={`/app/products/${f.productId}`}>Inspect product →</Link>
        ) : null}
        <label>
          Review state
          <select
            aria-label={`Review state for ${f.title}`}
            value={f.state ?? "OPEN"}
            disabled={disabled}
            onChange={(e) => onState(e.target.value)}
          >
            {["OPEN", "REVIEWED", "DISMISSED", "RESOLVED"].map((v) => (
              <option key={v} value={v}>
                {v.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}


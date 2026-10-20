"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { api } from "@/shared/lib/api";
import type {
  CommerceSnapshot,
  Finding,
  ProductAnalysis,
  VariantAnalysis,
} from "./commerce.types";
import "./commerce.css";

export type CommerceView =
  | "home"
  | "findings"
  | "products"
  | "inventory"
  | "sales"
  | "refunds"
  | "discounts"
  | "opportunities"
  | "briefs"
  | "quality";
const views: Record<CommerceView, { title: string; description: string }> = {
  home: {
    title: "Your store, understood.",
    description:
      "What changed, what needs attention, and the evidence behind it.",
  },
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
    title: "Keep the right variants available.",
    description:
      "Availability gaps, stock runway and slow movement. No supplier setup required.",
  },
  sales: {
    title: "Understand the change.",
    description:
      "Which products account for the movement in net product sales.",
  },
  refunds: {
    title: "Refund pressure",
    description:
      "Compare equally aged sales cohorts, with 30 days for refunds to appear.",
  },
  discounts: {
    title: "See the cost of the offer.",
    description:
      "Allocated discounts and realized product sales. Profit impact is not inferred.",
  },
  opportunities: {
    title: "Products with a connection.",
    description: "Basket associations worth testing as a bundle or cross-sell.",
  },
  briefs: {
    title: "Your weekly business brief",
    description:
      "Period-labelled summaries generated automatically from Shopify evidence.",
  },
  quality: {
    title: "Know what the data covers.",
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

export function CommerceWorkspace({
  view = "home",
  productId,
}: {
  view?: CommerceView;
  productId?: string;
}) {
  const { store } = useSession();
  const [days, setDays] = useState(7);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("ALL");
  const [state, setState] = useState("OPEN");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const resource = useStoreResource<CommerceSnapshot>(
    `/commerce/snapshot?days=${days}`,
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
        `/v1/stores/${store.id}/commerce/snapshot?days=${days}&fresh=true`,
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
    <div className="commerce-controls">
      <label>
        Compare{" "}
        <select
          aria-label="Analysis period"
          value={days}
          onChange={(e) => {
            setDays(Number(e.target.value));
            setPage(0);
          }}
        >
          <option value={7}>7 completed days</option>
          <option value={28}>28 completed days</option>
        </select>
      </label>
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
    <div className="commerce-pagination">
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
    <label className="commerce-search">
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
    <div className="commerce-metrics">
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
    <section className="commerce-panel">
      <div className="commerce-panel-heading">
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
      <div className="commerce-table-wrap">
        <table>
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
      <p className="commerce-note">
        Product sales exclude shipping and tax. Late refunds can update a sale
        cohort. Unit and realized-price/mix effects are accounting explanations,
        not causes.
      </p>
    </section>
  );
  const variantTable = (
    <section className="commerce-panel">
      <div className="commerce-panel-heading">
        <div>
          <span>Observed Shopify inventory</span>
          <h2>Variant availability & movement</h2>
        </div>
        {searchBox}
      </div>
      <div className="commerce-tabs" aria-label="Inventory filter">
        {[
          ["ALL", "All variants"],
          ["GAPS", "Unavailable stock"],
          ["RUNWAY", "Short runway"],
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
      <div className="commerce-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product / variant</th>
              <th>Available</th>
              <th>Sold / 28 days</th>
              <th>Stock runway</th>
              <th>Coverage</th>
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
      <p className="commerce-note">
        Runway uses recent observed sales rates, not supplier lead times.
        Untracked stock, backorders, stale balances and sparse sales do not
        receive a runway estimate. Slow movement requires observations on at
        least 28 days.
      </p>
    </section>
  );

  return (
    <div className="commerce-workspace">
      {productId ? (
        <p>
          <Link
            href={`/app/products/${encodeURIComponent(productId)}/economics`}
          >
            Product economics & detailed analytics →
          </Link>
        </p>
      ) : null}
      <header className="commerce-heading">
        <div>
          <span className="commerce-eyebrow">
            Metrico / Shopify intelligence
          </span>
          <h1>{identity.title}</h1>
          <p>{identity.description}</p>
        </div>
        {tools}
      </header>
      {message ? (
        <div className="commerce-notice" role="alert">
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
          <div className="commerce-period">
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
            <div className="commerce-notice" role="status">
              <strong>Findings are waiting for complete evidence.</strong>
              <p>{data.readiness.reason}</p>
              <Link href="/app/integrations">
                Review Shopify synchronization
              </Link>
            </div>
          ) : null}
          {view === "home" ||
          view === "sales" ||
          view === "products" ||
          view === "discounts"
            ? summary
            : null}
          {view === "home" ? (
            <>
              <section className="commerce-home-grid">
                <div className="commerce-panel">
                  <div className="commerce-panel-heading">
                    <div>
                      <span>Since the previous period</span>
                      <h2>The biggest movements</h2>
                    </div>
                    <Link href="/app/analytics">See breakdown</Link>
                  </div>
                  {[...data.products]
                    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
                    .slice(0, 5)
                    .map((p) => (
                      <div className="commerce-movement" key={p.id}>
                        <Link href={`/app/products/${p.id}`}>{p.title}</Link>
                        <strong>{signed(p.change, money)}</strong>
                      </div>
                    ))}
                  {!data.products.length ? (
                    <Empty
                      title="Your first sales analysis starts here"
                      detail="After Shopify synchronization, paid orders become product sales and change breakdowns automatically."
                    />
                  ) : null}
                </div>
                <div className="commerce-panel">
                  <div className="commerce-panel-heading">
                    <div>
                      <span>Next checks</span>
                      <h2>
                        {
                          data.findings.filter(
                            (f) => (f.state ?? "OPEN") === "OPEN",
                          ).length
                        }{" "}
                        open{" "}
                        {data.findings.filter(
                          (f) => (f.state ?? "OPEN") === "OPEN",
                        ).length === 1
                          ? "finding"
                          : "findings"}
                      </h2>
                    </div>
                    <Link href="/app/intelligence">Review findings</Link>
                  </div>
                  {data.findings
                    .filter((f) => (f.state ?? "OPEN") === "OPEN")
                    .slice(0, 3)
                    .map((f) => (
                      <article className="commerce-finding-preview" key={f.key}>
                        <span>{f.category.toLowerCase()}</span>
                        <h3>{f.title}</h3>
                        <p>{f.summary}</p>
                      </article>
                    ))}
                  {!data.findings.some(
                    (f) => (f.state ?? "OPEN") === "OPEN",
                  ) ? (
                    <Empty
                      title="No open findings"
                      detail="No supported rule currently needs your attention. Limited evidence is shown separately; an empty feed is not a guarantee of store health."
                    />
                  ) : null}
                </div>
              </section>
              <div className="commerce-inline-links">
                <Link href="/app/inventory">Check variant availability →</Link>
                <Link href="/app/intelligence/opportunities">
                  Explore bought-together products →
                </Link>
                <Link href="/app/reports">Read weekly briefs →</Link>
              </div>
            </>
          ) : null}
          {view === "findings" ? (
            <>
              <div className="commerce-controls">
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
                    disabled={busy}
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
            <section className="commerce-panel">
              <div className="commerce-panel-heading">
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
              <div className="commerce-table-wrap">
                <table>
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
              <p className="commerce-note">
                Refunds do not establish physical returns or a product defect.
                Shipping-only refunds are not product-unit refunds.
              </p>
            </section>
          ) : null}
          {view === "opportunities" ? (
            <section className="commerce-panel">
              <div className="commerce-panel-heading">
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
              <p className="commerce-note">
                {data.basketCoverage.orders} qualifying orders analyzed;{" "}
                {data.basketCoverage.skippedLargeBaskets} baskets over 50
                products excluded. Associations do not guarantee extra sales.
                Metrico does not create bundles or change prices.
              </p>
            </section>
          ) : null}
          {view === "briefs" ? (
            <section className="commerce-panel">
              <h2>Completed weeks</h2>
              {briefs.error ? <p role="alert">{briefs.error}</p> : null}
              {briefs.loading ? (
                <p role="status">Reading weekly briefs…</p>
              ) : null}
              {briefs.data?.items.map((b) => (
                <details className="commerce-brief" key={b.id}>
                  <summary>
                    <span>Week of {b.week}</span>
                    <strong>
                      {new Intl.NumberFormat("en", {
                        style: "currency",
                        currency: b.snapshot.currency,
                        maximumFractionDigits: 2,
                      }).format(b.snapshot.current.net)}
                    </strong>
                    <span>{b.snapshot.current.orders} paid orders</span>
                  </summary>
                  <p>
                    Sales period {b.snapshot.window.from} to{" "}
                    {b.snapshot.window.to}. Evidence captured{" "}
                    {new Date(b.generatedAt).toLocaleDateString()}.
                  </p>
                  <p>
                    {b.snapshot.findings.length} supported findings at
                    evaluation.
                  </p>
                  {b.snapshot.findings.slice(0, 8).map((f) => (
                    <p key={f.key}>
                      <strong>{f.title}</strong> — {f.summary}
                    </p>
                  ))}
                  <p className="commerce-note">
                    This stored brief does not silently update after later
                    refunds. Current inventory observations are not backdated
                    into a historical brief.
                  </p>
                </details>
              ))}
              {briefs.data && !briefs.data.items.length ? (
                <Empty
                  title="Your first weekly brief is being prepared"
                  detail="Metrico generates the latest completed week automatically after a successful evaluation. No report configuration is required."
                />
              ) : null}
            </section>
          ) : null}
          {view === "quality" ? (
            <section className="commerce-panel">
              <h2>Automatic data checks</h2>
              <dl className="commerce-evidence">
                <div>
                  <dt>Evaluation</dt>
                  <dd>{data.readiness.complete ? "Complete" : "Limited"}</dd>
                </div>
                <div>
                  <dt>Orders evaluated</dt>
                  <dd>{data.readiness.evaluatedOrders}</dd>
                </div>
                <div>
                  <dt>Variants evaluated</dt>
                  <dd>{data.readiness.evaluatedVariants}</dd>
                </div>
                <div>
                  <dt>Order-access coverage starts</dt>
                  <dd>{data.readiness.historyFrom}</dd>
                </div>
                <div>
                  <dt>Fresh inventory balances</dt>
                  <dd>
                    {data.variants.filter((v) => v.coverage === "FRESH").length}
                  </dd>
                </div>
                <div>
                  <dt>Stale or unknown balances</dt>
                  <dd>
                    {
                      data.variants.filter(
                        (v) =>
                          v.coverage === "STALE" || v.coverage === "UNKNOWN",
                      ).length
                    }
                  </dd>
                </div>
              </dl>
              <ul>
                {data.readiness.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <h3>How these numbers work</h3>
              <ul>
                {data.methodology.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <Link href="/app/integrations">Open Shopify connection</Link>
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
  return (
    <section className="commerce-metric">
      <h2>{title}</h2>
      <strong>{value}</strong>
      <p>{detail}</p>
    </section>
  );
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
        <Link href={`/app/products/${p.id}`}>{p.title}</Link>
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
        <Link href={`/app/products/${v.productId}`}>{v.productTitle}</Link>
        <small>
          {v.title}
          {v.backorders ? " · Continues selling without stock" : ""}
        </small>
      </td>
      <td>{v.available ?? "Unknown"}</td>
      <td>{v.sold28}</td>
      <td>{v.daysCover === null ? "Unavailable" : `${v.daysCover} days`}</td>
      <td>
        <span className="commerce-status">{v.coverage.toLowerCase()}</span>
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
    <article className="commerce-panel commerce-finding">
      <div className="commerce-finding-top">
        <span>{f.category.toLowerCase()}</span>
        <span>
          {f.severity === "HIGH" ? "Priority" : "Review"} ·{" "}
          {(f.state ?? "OPEN").toLowerCase()}
        </span>
      </div>
      <h2>{f.title}</h2>
      <p>{f.summary}</p>
      <details>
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

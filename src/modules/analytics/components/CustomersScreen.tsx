"use client";

import type { AnalyticsRange } from "../analytics.types";
import { useSession } from "@/modules/session/SessionProvider";
import { MerchantDonut } from "@/shared/components/analytics/MerchantCharts";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { getCustomerAnalytics } from "../analytics.api";
import { formatChange, formatPercent } from "../analytics.formatters";
import { AnalyticsKpi } from "./AnalyticsKpi";

export function CustomersScreen({ embedded = false, range = { days: 30 } }: { embedded?: boolean; range?: AnalyticsRange }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const resource = useApiResource(
    storeId ? `customer-analytics:${storeId}:${JSON.stringify(range)}` : null,
    () => getCustomerAnalytics(storeId!, range),
  );

  if (!store) return null;
  const data = resource.data;

  return (
    <div className="feature-page analytics-page customers-analytics-page">
      {!embedded ? (
      <PageHeader
        eyebrow="Analytics"
        title="Customers"
        description="New and returning order behavior from Shopify history, without exposing customer PII."
        actions={<button className="secondary-button" type="button" onClick={() => void resource.reload()}>Refresh</button>}
      />
      ) : <h2>Customer behavior in detail</h2>}

      {resource.loading ? <StatePanel title="Loading customer history…" /> : null}
      {resource.error ? <StatePanel tone="error" title="Customer analytics could not be loaded." description={resource.error} action={<button className="secondary-button" onClick={() => void resource.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v1-overview-toolbar customer-coverage-bar">
            <div><SourceBadge source="SHOPIFY" /><div><strong>Order classification</strong><span>{data.window.current.from} → {data.window.current.to}</span></div></div>
            <div className="v1-overview-toolbar-meta"><span className="v1-range-chip">KNOWN {formatPercent(data.coverage.current)}</span><span className="v1-range-chip muted">PRIOR {formatPercent(data.coverage.comparison)}</span></div>
          </section>

          <section className="v1-kpi-grid analytics-kpi-grid">
            <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(data.total.current.orders)} change={data.total.change.orders} />
            <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(data.total.current.netOrderValue, data.currency)} change={data.total.change.netOrderValue} />
            <AnalyticsKpi source="SHOPIFY" label="New orders" value={formatNumber(data.total.current.newOrders)} change={data.total.change.newOrders} />
            <AnalyticsKpi source="SHOPIFY" label="Returning orders" value={formatNumber(data.total.current.returningOrders)} change={data.total.change.returningOrders} />
          </section>

          <div className="v3-dashboard-grid v3-equal customer-insight-grid">
            <ChartCard eyebrow="Order mix" title="New vs returning customers" description="Order volume by privacy-minimized Shopify classification.">
              <RankedBars
                items={[
                  { label: "New", value: data.segments.new.current.orders, displayValue: formatNumber(data.segments.new.current.orders), meta: formatMoney(data.segments.new.current.netOrderValue, data.currency), tone: "commerce" },
                  { label: "Returning", value: data.segments.returning.current.orders, displayValue: formatNumber(data.segments.returning.current.orders), meta: formatMoney(data.segments.returning.current.netOrderValue, data.currency), tone: "info" },
                  { label: "Unknown", value: data.segments.unknown.current.orders, displayValue: formatNumber(data.segments.unknown.current.orders), meta: "Classification unavailable", tone: "warning" },
                ]}
              />
            </ChartCard>
            <ChartCard eyebrow="Value mix" title="Net order value by segment" description="Shopify net order value, kept separate by customer classification.">
              <RankedBars
                items={[
                  { label: "New", value: data.segments.new.current.netOrderValue, displayValue: formatMoney(data.segments.new.current.netOrderValue, data.currency), meta: `${formatNumber(data.segments.new.current.units)} units`, tone: "commerce" },
                  { label: "Returning", value: data.segments.returning.current.netOrderValue, displayValue: formatMoney(data.segments.returning.current.netOrderValue, data.currency), meta: `${formatNumber(data.segments.returning.current.units)} units`, tone: "profit" },
                  { label: "Unknown", value: data.segments.unknown.current.netOrderValue, displayValue: formatMoney(data.segments.unknown.current.netOrderValue, data.currency), meta: "Classification unavailable", tone: "warning" },
                ]}
              />
            </ChartCard>
          </div>

          <MerchantDonut title="Orders by customer type" note="Each Shopify order belongs to one segment. These are order counts, not unique customer counts." points={[{ label: "New", value: data.segments.new.current.orders }, { label: "Returning", value: data.segments.returning.current.orders }, { label: "Unknown", value: data.segments.unknown.current.orders }]} />
          <section className="v1-data-surface commerce-primary-table">
            <div className="v1-data-toolbar"><div><span>Shopify</span><h2>Segment detail</h2></div><SourceBadge source="SHOPIFY" /></div>
            <div className="table-wrap">
              <table className="v1-analytics-table">
                <thead><tr><th>Segment</th><th>Orders</th><th>Net order value</th><th>AOV</th><th>Units</th><th>Refunds</th><th>Order change</th><th>Value change</th></tr></thead>
                <tbody>
                  <SegmentRow name="New" pair={data.segments.new} currency={data.currency} />
                  <SegmentRow name="Returning" pair={data.segments.returning} currency={data.currency} />
                  <SegmentRow name="Unknown" pair={data.segments.unknown} currency={data.currency} />
                </tbody>
              </table>
            </div>
          </section>

          {data.coverage.current < 0.8 ? <StatePanel tone="warning" eyebrow="COVERAGE LIMIT" title="A material share of orders cannot be classified yet." description={`Known customer-order classification coverage is ${formatPercent(data.coverage.current)}. Unknown orders remain explicit instead of being guessed as new or returning.`} /> : null}

          <p className="data-footnote compact">Customer analytics use privacy-minimized Shopify order classification; this workspace does not expose customer PII. Methodology: {data.methodology.replaceAll("_", " ").toLowerCase()}.</p>
        </>
      ) : null}
    </div>
  );
}

function SegmentRow({ name, pair, currency }: { name: string; pair: { current: { orders: number; netOrderValue: number; aov: number | null; units: number; refunds: number }; change: { orders: number | null; netOrderValue: number | null } }; currency: string }) {
  return <tr><td><strong>{name}</strong></td><td>{formatNumber(pair.current.orders)}</td><td><strong>{formatMoney(pair.current.netOrderValue, currency)}</strong></td><td>{pair.current.aov == null ? "—" : formatMoney(pair.current.aov, currency)}</td><td>{formatNumber(pair.current.units)}</td><td>{formatMoney(pair.current.refunds, currency)}</td><td>{formatChange(pair.change.orders)}</td><td>{formatChange(pair.change.netOrderValue)}</td></tr>;
}

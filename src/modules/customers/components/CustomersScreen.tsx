"use client";

import { useEffect, useState } from "react";
import { getCustomers, type CustomerSegments } from "../customers.api";
import { SegmentsCards } from "./SegmentsCards";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { Card, ChannelChip, DataTable, DsPageHeader, EmptyState, KpiTile, PerformanceChart, ProductCell, ScoreRing, StackedBar, Value, demoProductIdFromTitle, type Column, LoadingState } from "@/shared/design-system";
import { GaugeCard, LineIcon } from "@/shared/design-system/kit";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useDataSource } from "@/modules/demo-data/scenario";
import { useSession } from "@/modules/session/SessionProvider";
import { LiveCustomersScreen } from "./LiveCustomersScreen";
import { CustomersBoardView } from "./CustomersBoard";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { CustomerGroup, CustomersData } from "@/modules/demo-data/types";
import { egp } from "@/shared/lib/display-currency";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const monthLabel = (cohort: string) => new Date(`${cohort}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export function CustomersScreen() {
  const { store } = useSession();
  const [source] = useDataSource(store?.id);
  return source === "live" && store?.id ? <LiveCustomersScreen key={store.id} storeId={store.id} /> : <DemoCustomersScreen />;
}

/** Who buys how often and who to win back, from the server's demo customers. If the server cannot answer, nothing is drawn: the rest of the demo page does not depend on it. */
function DemoSegments() {
  const { store } = useSession();
  const { filters } = useSharedFilters();
  const [seg, setSeg] = useState<CustomerSegments | null>(null);
  const [currency, setCurrency] = useState("EGP");
  useEffect(() => {
    if (!store?.id) return;
    let off = false;
    getCustomers(store.id, { from: filters.from, to: filters.to }, { serverDemo: true }).then((d) => { if (!off) { setSeg(d.segments ?? null); setCurrency(d.currency || "EGP"); } }, () => { if (!off) setSeg(null); });
    return () => { off = true; };
  }, [store?.id, filters.from, filters.to]);
  return seg ? <SegmentsCards segments={seg} currency={currency} /> : null;
}

function DemoCustomersScreen() {
  const { data, loading, error, isDemo } = useAreaData<CustomersData>("customers", (c, r) => c.customers(r));
  const [metric, setMetric] = useState<"retention" | "ltv">("retention");

  // A month no cohort has reached yet has no point on the line; it is not 0.
  const retention = Array.from({ length: 13 }, (_, month) => {
    const reached = (data?.cohortTable ?? []).map((r) => r.months[month]).filter((m) => m !== null && m !== undefined).map((m) => m!.retentionPct);
    return { month, value: reached.length ? reached.reduce((a, b) => a + b, 0) / reached.length : null };
  }).filter((r): r is { month: number; value: number } => r.value !== null);

  const groupColumns = (title: string): Column<CustomerGroup>[] => [
    { key: "l", header: title, render: (g) => (title === "First product" ? <ProductCell productId={demoProductIdFromTitle(g.label)} title={g.label} /> : title === "Channel" && ["Meta", "TikTok", "Google Ads", "Google Ads"].includes(g.label) ? <ChannelChip channel={g.label.startsWith("Google") ? "google" : g.label.toLowerCase()}>{g.label}</ChannelChip> : g.label) },
    { key: "c", header: "New customers", align: "end", render: (g) => g.customers },
    { key: "r", header: "Revenue", align: "end", render: (g) => egp(g.revenue) },
    { key: "a", header: "AOV", align: "end", render: (g) => (g.aov === null ? <Value state={{ kind: "unknown" }} /> : egp(g.aov)) },
    { key: "p", header: "Repeat rate", align: "end", render: (g) => <Value state={g.repeatRatePct} format={pct} /> },
  ];

  return (
    <div className="mx-page" data-testid="customers-screen">
      <DsPageHeader title="Customers" description="Aggregate customer analytics. No names, emails, phone numbers or addresses are shown anywhere." preview={isDemo} actions={<ScenarioSwitch live />} />
      {error ? <EmptyState title="Could not load Customers" description={error} /> : loading || !data ? <LoadingState /> : (
        <div className="mx-stack">
          <section aria-label="Key numbers">
            <div className="mx-kpis4">
              <KpiTile icon={<LineIcon name="userPlus" />} label="New customers" state={{ kind: "number", value: data.newCustomers, source: "shopify" }} hint="First order in this period" />
              <KpiTile icon={<LineIcon name="users" />} label="Returning customers" state={{ kind: "number", value: data.returningCustomers, source: "shopify" }} hint="Ordered before this period" />
              <KpiTile icon={<LineIcon name="money" />} label="Revenue from new customers" state={data.revenueNew} format={egp} />
              <KpiTile icon={<LineIcon name="repeat" />} label="Revenue from returning customers" state={data.revenueReturning} format={egp} />
              <KpiTile icon={<LineIcon name="repeat" />} label="Repeat rate" state={data.repeatRatePct} format={pct} hint="Customers with more than one order" />
              <KpiTile icon={<LineIcon name="clock" />} label="Average time to second order" state={data.daysToSecondOrder} format={(n) => `${n} days`} />
              <KpiTile icon={<LineIcon name="bag" />} label="AOV, new customers" state={data.aovNew} format={egp} />
              <KpiTile icon={<LineIcon name="bag" />} label="AOV, returning customers" state={data.aovReturning} format={egp} />
            </div>
          </section>

          {data.board ? <CustomersBoardView board={data.board} tables={[
            { id: "channel", label: "By first-order channel", content: <div data-testid="customers-by-channel"><DataTable caption="New customers by first-order channel" rows={data.byChannel} rowKey={(g) => g.label} columns={groupColumns("Channel")} /><p className="mx-note mx-cohort-note">Organic and Direct orders are not attributed to an ad.</p></div> },
            { id: "product", label: "By first product", content: <div data-testid="customers-by-product"><DataTable caption="New customers by first product" rows={data.byProduct} rowKey={(g) => g.label} columns={groupColumns("First product")} /></div> },
          ]} /> : null}

          <DemoSegments />

          <div className="mx-grid mx-grid-3" data-testid="customers-visuals">
            <Card title="New and returning customers">
              <GaugeCard
                ariaLabel={`Customers in this period: ${data.newCustomers} new, ${data.returningCustomers} returning`}
                centerValue={String(data.newCustomers + data.returningCustomers)}
                centerLabel="customers"
                formatValue={String}
                items={[{ key: "new", label: "New", value: data.newCustomers, share: null, display: String(data.newCustomers), color: "var(--mx-chart-1)" }, { key: "returning", label: "Returning", value: data.returningCustomers, share: null, display: String(data.returningCustomers), color: "var(--mx-chart-3)" }]}
              />
            </Card>
            <Card title="Where the revenue comes from" money>
              {"value" in data.revenueNew && typeof data.revenueNew.value === "number" && "value" in data.revenueReturning && typeof data.revenueReturning.value === "number" ? (
                <StackedBar
                  ariaLabel={`Revenue: new customers ${egp(data.revenueNew.value)}, returning customers ${egp(data.revenueReturning.value)}`}
                  segments={[{ label: "New customers", value: data.revenueNew.value, color: "var(--mx-chart-1)", display: egp(data.revenueNew.value) }, { label: "Returning customers", value: data.revenueReturning.value, color: "var(--mx-chart-3)", display: egp(data.revenueReturning.value) }]}
                />
              ) : <p className="mx-note">Revenue split is not available yet.</p>}
              <p className="mx-note" style={{ marginBlockStart: "var(--mx-space-3)" }}>Revenue basis: {data.revenueLabel}.</p>
            </Card>
            <Card title="Repeat rate">
              {"value" in data.repeatRatePct && typeof data.repeatRatePct.value === "number" ? (
                <div className="mx-rings"><div className="mx-ring-item"><ScoreRing value={Math.round(data.repeatRatePct.value * 100)} label="%" tone="success" size={110} /><span>Customers who ordered more than once</span></div></div>
              ) : <Value state={data.repeatRatePct} format={pct} />}
            </Card>
          </div>

          <Card title="Average retention by month since first order">
            <PerformanceChart
              title="Cohorts"
              dates={retention.map((r) => `M${r.month}`)}
              labels={retention.map((r) => `M${r.month}`)}
              longLabels={retention.map((r) => `Month ${r.month} after the first order`)}
              metrics={[{ key: "retention", label: "Retention", color: "var(--mx-chart-3)", values: retention.map((r) => r.value), format: pct, axis: (n) => `${Math.round(n * 100)}%`, headline: "Share of customers who come back", note: "Averaged over the cohorts that have reached each month" }]}
            />
          </Card>

          <Card
            title="Monthly cohorts"
            actions={
              <label className="mx-filter-field"><span>Show</span>
                <select aria-label="Cohort measure" value={metric} onChange={(e) => setMetric(e.target.value as "retention" | "ltv")}>
                  <option value="retention">Retention %</option>
                  <option value="ltv">Cumulative net revenue per customer (LTV)</option>
                </select>
              </label>
            }
            padded={false}
          >
            <p className="mx-note mx-cohort-note" data-testid="cohort-label">Revenue basis: {data.revenueLabel}. Months that have not happened yet are shown as a dash, not as 0.</p>
            <div className="mx-table-wrap">
              <table className="mx-table mx-cohort-table" data-testid="cohort-table">
                <caption className="mx-visually-hidden">{metric === "retention" ? "Retention by first-order month" : "Cumulative net revenue per customer by first-order month"}</caption>
                <thead>
                  <tr>
                    <th scope="col">First order</th>
                    <th scope="col" data-align="end">Customers</th>
                    {Array.from({ length: 13 }, (_, k) => <th key={k} scope="col" data-align="end">M{k}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {data.cohortTable.map((row) => {
                    const max = Math.max(1, ...row.months.filter((m) => m !== null).map((m) => m!.ltv));
                    return (
                      <tr key={row.cohort}>
                        <th scope="row">{monthLabel(row.cohort)}</th>
                        <td data-align="end">{row.size}</td>
                        {row.months.map((m, k) => {
                          if (m === null) return <td key={k} data-align="end" className="mx-cohort-empty" aria-label="Not reached yet" title="Not reached yet">–</td>;
                          const intensity = metric === "retention" ? m.retentionPct : m.ltv / max;
                          return (
                            <td key={k} data-align="end" className="mx-cohort-cell" style={{ background: `color-mix(in srgb, var(--mx-accent) ${Math.round(intensity * 38)}%, transparent)` }}>
                              {metric === "retention" ? pct(m.retentionPct) : egp(m.ltv)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {data.board ? null : <>
          <Card title="By first-order channel" padded={false}>
            <DataTable caption="New customers by first-order channel" rows={data.byChannel} rowKey={(g) => g.label} columns={groupColumns("Channel")} />
            <p className="mx-note mx-cohort-note">Organic and Direct orders are not attributed to an ad.</p>
          </Card>
          <Card title="By first product" padded={false}>
            <DataTable caption="New customers by first product" rows={data.byProduct} rowKey={(g) => g.label} columns={groupColumns("First product")} />
          </Card>
          </>}
        </div>
      )}
    </div>
  );
}

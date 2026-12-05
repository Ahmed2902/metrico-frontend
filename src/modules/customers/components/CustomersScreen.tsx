"use client";

import { useState } from "react";
import { Card, ChannelChip, DataTable, DsPageHeader, EmptyState, KpiTile, ProductCell, Value, demoProductIdFromTitle, type Column } from "@/shared/design-system";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { CustomerGroup, CustomersData } from "@/modules/demo-data/types";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const monthLabel = (cohort: string) => new Date(`${cohort}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export function CustomersScreen() {
  const { data, loading, error, isDemo } = useAreaData<CustomersData>("customers", (c, r) => c.customers(r));
  const [metric, setMetric] = useState<"retention" | "ltv">("retention");

  const groupColumns = (title: string): Column<CustomerGroup>[] => [
    { key: "l", header: title, render: (g) => (title === "First product" ? <ProductCell productId={demoProductIdFromTitle(g.label)} title={g.label} /> : title === "Channel" && ["Meta", "TikTok", "Google Ads", "Google Ads (Beta)"].includes(g.label) ? <ChannelChip channel={g.label.startsWith("Google") ? "google" : g.label.toLowerCase()}>{g.label}</ChannelChip> : g.label) },
    { key: "c", header: "New customers", align: "end", render: (g) => g.customers },
    { key: "r", header: "Revenue", align: "end", render: (g) => egp(g.revenue) },
    { key: "a", header: "AOV", align: "end", render: (g) => (g.aov === null ? <Value state={{ kind: "unknown" }} /> : egp(g.aov)) },
    { key: "p", header: "Repeat rate", align: "end", render: (g) => <Value state={g.repeatRatePct} format={pct} /> },
  ];

  return (
    <div className="mx-page" data-testid="customers-screen">
      <DsPageHeader title="Customers" description="Aggregate customer analytics. No names, emails, phone numbers or addresses are shown anywhere." preview={isDemo} actions={isDemo ? <ScenarioSwitch /> : undefined} />
      {error ? <EmptyState title="Could not load Customers" description={error} /> : loading || !data ? <EmptyState title="Loading…" /> : (
        <div className="mx-stack">
          <section aria-label="Key numbers">
            <div className="mx-grid">
              <KpiTile label="New customers" state={{ kind: "number", value: data.newCustomers, source: "shopify" }} hint="First order in this period" />
              <KpiTile label="Returning customers" state={{ kind: "number", value: data.returningCustomers, source: "shopify" }} hint="Ordered before this period" />
              <KpiTile label="Revenue from new customers" state={data.revenueNew} format={egp} />
              <KpiTile label="Revenue from returning customers" state={data.revenueReturning} format={egp} />
              <KpiTile label="Repeat rate" state={data.repeatRatePct} format={pct} hint="Customers with more than one order" />
              <KpiTile label="Average time to second order" state={data.daysToSecondOrder} format={(n) => `${n} days`} />
              <KpiTile label="AOV, new customers" state={data.aovNew} format={egp} />
              <KpiTile label="AOV, returning customers" state={data.aovReturning} format={egp} />
            </div>
          </section>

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

          <Card title="By first-order channel" padded={false}>
            <DataTable caption="New customers by first-order channel" rows={data.byChannel} rowKey={(g) => g.label} columns={groupColumns("Channel")} />
            <p className="mx-note mx-cohort-note">Organic and Direct orders are not attributed to an ad.</p>
          </Card>
          <Card title="By first product" padded={false}>
            <DataTable caption="New customers by first product" rows={data.byProduct} rowKey={(g) => g.label} columns={groupColumns("First product")} />
          </Card>
        </div>
      )}
    </div>
  );
}

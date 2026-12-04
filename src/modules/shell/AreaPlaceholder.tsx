"use client";

import type { ReactNode } from "react";
import { Badge, Card, DataTable, DsPageHeader, EmptyState, KpiTile, type Column } from "@/shared/design-system/Components";
import { SourceLabel } from "@/shared/design-system/ValueStates";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { AdvisorData, CostLine, CustomersData, MoneyData } from "@/modules/demo-data/types";

const egp = (n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

function Frame({ title, description, isDemo, children }: { title: string; description: string; isDemo: boolean; children: ReactNode }) {
  const { filters, timeZoneLabel } = useSharedFilters();
  return (
    <div className="mx-page" data-testid={`area-${title.toLowerCase()}`}>
      <DsPageHeader title={title} description={description} preview={isDemo} actions={isDemo ? <ScenarioSwitch /> : undefined} />
      <p className="mx-visually-hidden" data-testid="filter-readout">
        <span data-testid="readout-period">{filters.from} to {filters.to}</span>
        <span data-testid="readout-compare">{filters.compare}</span>
        <span data-testid="readout-currency">{filters.currency ?? "Store currency"}</span>
        <span>{timeZoneLabel}</span>
      </p>
      <div className="mx-stack">{children}</div>
    </div>
  );
}

function Status({ loading, error, children }: { loading: boolean; error: string | null; children: ReactNode }) {
  if (error) return <EmptyState title="Could not load this screen" description={error} />;
  if (loading) return <EmptyState title="Loading…" />;
  return <>{children}</>;
}

export function AdvisorArea() {
  const { data, loading, error, isDemo } = useAreaData<AdvisorData>("advisor", (c, r) => c.advisor(r));
  return (
    <Frame title="Advisor" description="One evidence-backed feed of what needs attention. Advice only, never actions." isDemo={isDemo}>
      <Status loading={loading} error={error}>
        {data ? (
          <Card title="What needs attention" padded={false}>
            <ul className="mx-finding-list">
              {data.findings.map((f) => (
                <li key={f.id}>
                  <div><Badge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warning" : "neutral"}>{f.severity}</Badge> <strong>{f.title}</strong></div>
                  <p>{f.evidence}</p>
                  <p className="mx-finding-advice">{f.suggestion}</p>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </Status>
    </Frame>
  );
}

export function MoneyArea() {
  const { data, loading, error, isDemo } = useAreaData<MoneyData>("money", (c, r) => c.money(r));
  const columns: Column<CostLine>[] = [
    { key: "category", header: "Category", render: (l) => l.category },
    { key: "name", header: "Cost", render: (l) => l.name },
    { key: "source", header: "Source", render: (l) => (l.source ? <SourceLabel source={l.source} /> : l.sourceLabel) },
    { key: "amount", header: "Amount", align: "end", render: (l) => egp(l.amount) },
  ];
  return (
    <Frame title="Money" description="Revenue, costs and profit with the source of every number." isDemo={isDemo}>
      <Status loading={loading} error={error}>
        {data ? (
          <>
            <div className="mx-grid">
              <KpiTile label="Revenue" state={data.revenue} format={egp} />
              <KpiTile label="Net profit" state={data.netProfit} format={egp} />
              <KpiTile label={`Shipping profit or loss (${data.shippingSource})`} state={data.shippingProfitLoss} format={egp} />
            </div>
            <Card title="Costs by category and source" padded={false}>
              <DataTable caption="Costs" rows={data.costs} rowKey={(l) => l.name} columns={columns} />
            </Card>
          </>
        ) : null}
      </Status>
    </Frame>
  );
}

export function CustomersArea() {
  const { data, loading, error, isDemo } = useAreaData<CustomersData>("customers", (c, r) => c.customers(r));
  return (
    <Frame title="Customers" description="Aggregate customer analytics: new vs returning, repeat rate and lifetime value." isDemo={isDemo}>
      <Status loading={loading} error={error}>
        {data ? (
          <>
            <div className="mx-grid">
              <KpiTile label="New customers" state={{ kind: "number", value: data.newCustomers, source: "shopify" }} />
              <KpiTile label="Returning customers" state={{ kind: "number", value: data.returningCustomers, source: "shopify" }} />
              <KpiTile label="Repeat rate" state={data.repeatRatePct} format={pct} />
              <KpiTile label="Average order value" state={{ kind: "number", value: data.aov, source: "shopify" }} format={egp} />
            </div>
            <Card title="Cohorts: revenue per customer to date" padded={false}>
              <DataTable caption="Cohorts" rows={data.cohorts} rowKey={(c) => c.cohort} columns={[
                { key: "c", header: "First order month", render: (c) => c.cohort },
                { key: "s", header: "Customers", align: "end", render: (c) => c.size },
                { key: "r", header: "Revenue per customer", align: "end", render: (c) => egp(c.revenuePerCustomer) },
              ]} />
            </Card>
          </>
        ) : null}
      </Status>
    </Frame>
  );
}

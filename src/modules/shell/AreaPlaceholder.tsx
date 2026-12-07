"use client";

import { guardMoney } from "@/shared/lib/money-access";
import type { ReactNode } from "react";
import { Card, DataTable, DsPageHeader, EmptyState, KpiTile, type Column } from "@/shared/design-system/Components";
import { SourceLabel } from "@/shared/design-system/ValueStates";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { ScenarioSwitch } from "@/modules/demo-data/ScenarioSwitch";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import type { CostLine, MoneyData } from "@/modules/demo-data/types";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);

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

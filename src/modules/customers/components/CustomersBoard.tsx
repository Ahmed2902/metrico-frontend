"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Card, UnknownValue } from "@/shared/design-system";
import { ChangeChip, CollapsibleSection, CompareChart, DonutCard, FilterChips, MetricCard, TabbedCard, isUnknown, useUrlChoice, type TabbedCardTab } from "@/shared/design-system/kit";
import { useComparedTo } from "@/shared/design-system/kit/comparison";
import type { CustomersBoard as Board } from "@/modules/demo-data/types";
import "./customers-board.css";
import { displayCurrency, egp } from "@/shared/lib/display-currency";

const n1 = (n: number) => Number(n.toFixed(1)).toLocaleString("en-US");
const x1 = (n: number) => `${n.toFixed(1)}×`;
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const monthLabel = (cohort: string) => new Date(`${cohort}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

/* Customers (AHM-318): value against the cost of winning a customer, sales per customer, new against returning (one chart with a toggle), the buy-again cohorts
   and the by-channel and by-product tables in one tabbed card. Aggregates only: no customer is named, located or contacted. */
export function CustomersBoardView({ board, tables }: { board: Board; tables: TabbedCardTab[] }) {
  const [side, setSide] = useUrlChoice("nvr", ["new", "returning"], "new");
  const against = useComparedTo();
  const v = board.value, nvr = board.newVsReturning;
  const rough = v.coverage !== null && v.coverage.known < v.coverage.total;
  const costed = v.costedOrders && v.costedOrders.known < v.costedOrders.total ? v.costedOrders : null;
  const chosen = side === "new" ? nvr.newSales : nvr.returningSales;
  const topSize = Math.max(1, ...board.cohorts.map((c) => c.size));
  return (
    <div className="mx-stack" data-testid="customers-board">
      <div className="mx-grid mx-grid-2">
        <Card title="Customer value against what it costs to win one" money>
          <div data-testid="customers-value">
            <div className="mx-costs-head">
              <strong className="mx-costs-value" data-testid="customers-ratio">{isUnknown(v.ratio) ? <UnknownValue /> : x1(v.ratio.value as number)}</strong>
              <ChangeChip metric={v.ratio} format={x1} showEmpty />
              <span className="mx-note">earned per customer before ads for each {displayCurrency()} spent to win a new one</span>
            </div>
            <div className="mx-pair" style={{ marginBlockStart: "var(--mx-space-3)" }}>
              <div data-testid="customers-contribution"><MetricCard comparison label="Earned per customer before ads" metric={v.contributionPerCustomer} format={egp} money /></div>
              <div data-testid="customers-cac"><MetricCard comparison label="Cost per new customer" metric={v.costPerNewCustomer} format={egp} money /></div>
              <div data-testid="customers-profit"><MetricCard comparison label="Net profit per customer" metric={v.profitPerCustomer} format={egp} money /></div>
            </div>
            <p className="mx-note" data-testid="customers-ratio-basis" style={{ margin: 0 }}>The ratio is the first number divided by the second. Net profit is what is left after ads and fixed costs, so it is lower.</p>
            {costed && isUnknown(v.contributionPerCustomer) ? <p className="mx-note" data-testid="customers-costed" style={{ margin: 0 }}>{costed.known} of {costed.total} orders have all their costs, so this cannot be worked out yet. <Link className="mx-card-link" href="/app/settings?tab=costs">Add costs</Link></p> : null}
            {rough && v.coverage ? <p className="mx-note" data-testid="customers-rough" style={{ margin: 0 }}>Rough: only {v.coverage.known} of {v.coverage.total} products have a cost, so profit is approximate.</p> : v.coverage ? <p className="mx-note" style={{ margin: 0 }}>Every product has a cost.</p> : null}
          </div>
        </Card>
        <Card title="Sales per customer">
          <div className="mx-stack" style={{ gap: 14 }} data-testid="customers-sales">
            <div className="mx-pair">
              <MetricCard comparison label="Sales per customer" metric={board.sales.perCustomer} format={egp} money />
              <MetricCard comparison label="Orders per customer" metric={board.sales.ordersPerCustomer} format={n1} />
            </div>
            <DonutCard ariaLabel="Customers who ordered once and 2 or more times" items={board.sales.repeat.map((r) => ({ key: r.key, label: r.label, value: r.customers, share: r.share, display: String(r.customers) }))} centerValue={String(board.sales.repeat.reduce((t, r) => t + r.customers, 0))} centerLabel="customers" formatValue={(n) => String(n)} size={112} thickness={16} />
          </div>
        </Card>
      </div>

      <Card title="New against returning customers" money>
        <div className="mx-row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <FilterChips ariaLabel="New or returning customers" value={side} onChange={setSide} chips={[{ id: "new", label: "New customers", count: null }, { id: "returning", label: "Returning customers", count: null }]} />
          <span className="mx-note" data-testid="customers-first-time">{isUnknown(nvr.firstTime) ? "First-time customers Unknown" : <>First-time customers: <strong>{n1(nvr.firstTime.value as number)}</strong> <ChangeChip metric={nvr.firstTime} format={n1} /></>}</span>
        </div>
        <div className="mx-costs-head" style={{ marginBlockStart: 14 }} data-testid="customers-nvr-total">
          <strong className="mx-costs-value">{isUnknown(chosen) ? <UnknownValue /> : egp(chosen.value as number)}</strong>
          <ChangeChip metric={chosen} format={egp} showEmpty />
          <span className="mx-note">sales from {side === "new" ? "first orders" : "returning orders"}</span>
        </div>
        <CompareChart mode="line" series={chosen.series ?? { current: [], previous: [] }} format={egp} height={220} ariaLabel={`Sales from ${side === "new" ? "first" : "returning"} orders by day against ${against}`} />
      </Card>

      <CollapsibleSection id="customers-cohorts" index={2} title="Buy-again by first-order month" defaultOpen>
        <div className="mx-card mx-cohortcard" data-testid="customers-cohort-bars">
          <ol className="mx-cohortbars" aria-label="Share who bought again, by first-order month">
            {board.cohorts.map((c) => (
              <li key={c.cohort} data-cohort={c.cohort} data-size={c.size}>
                <span className="mx-cohortbars-value">{isUnknown(c.boughtAgain) ? <UnknownValue /> : pct1(c.boughtAgain.value as number)}</span>
                <span className="mx-cohortbars-bar" aria-hidden="true"><span style={{ blockSize: isUnknown(c.boughtAgain) ? "0%" : `${Math.max(3, c.boughtAgain.value as number)}%` }} /></span>
                <span className="mx-cohortbars-label">{monthLabel(c.cohort)}</span>
                <span className="mx-note">{c.size} customers</span>
              </li>
            ))}
          </ol>
          <p className="mx-note" style={{ margin: 0 }}>Each bar is the share of that month&apos;s first-time customers who ordered again. The month grid is in the cohort table below.</p>
        </div>
      </CollapsibleSection>

      {tables.length ? <TabbedCard title="Where customers come from" param="by" tabs={tables} /> : null}
    </div>
  );
}

export type { ReactNode };

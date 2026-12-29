"use client";

import Link from "next/link";
import { guardMoney } from "@/shared/lib/money-access";
import { Card, EmptyState, UnknownValue } from "@/shared/design-system";
import { ChangeChip, CollapsibleSection, CompareBars, isUnknown } from "@/shared/design-system/kit";
import type { CostBoard } from "@/modules/demo-data/types";
import "./costs-row.css";

const moneyIn = (currency: string) => guardMoney((n: number) => `${currency} ${Math.round(n).toLocaleString("en-US")}`);
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
/* One colour per cost, the same as on the flow above. */
const COLOR: Record<string, string> = { cogs: "var(--mx-chart-1)", ads: "var(--mx-chart-2)", adSpend: "var(--mx-chart-2)", adVat: "var(--mx-chart-3)", shipping: "var(--mx-chart-5)", shippingCost: "var(--mx-chart-5)", fees: "var(--mx-chart-6)", paymentFees: "var(--mx-chart-6)", fixed: "var(--mx-chart-4)", other: "var(--mx-chart-4)", fixedCosts: "var(--mx-chart-4)", otherCosts: "var(--mx-text-secondary)", oneOffExpenses: "var(--mx-text-muted)" };
const colorOf = (key: string) => COLOR[key] ?? "var(--mx-border-strong)";

/* Money, top (AHM-322): total costs with one stacked bar and the % of sales, next to cost per order by part. Costs colour an increase as bad (goodWhen down).
   The parts and the returned-parcel fees are the server's own numbers and add up to the total. */
export function CostsRow({ board, currency = "EGP", live = false, compare = true }: { board: CostBoard; currency?: string; /** Real data, where an open return can be answered. */ live?: boolean; /** Off when the page does not compare with the period just before. */ compare?: boolean }) {
  const egp = moneyIn(currency);
  // The bar is drawn in proportion to each part of the total; the numbers on screen are the server's.
  const total = board.total.value ?? 0;
  const width = (v: number | null) => (total > 0 && v ? `${(v / total) * 100}%` : "0%");
  return (
    <div className="mx-grid mx-grid-2" data-testid="costs-row">
      <Card title="Total costs" money>
        <div className="mx-costs-head" data-testid="costs-total">
          <strong className="mx-costs-value">{isUnknown(board.total) ? <UnknownValue /> : egp(board.total.value as number)}</strong>
          {compare ? <ChangeChip metric={board.total} format={egp} showEmpty /> : null}
          {!isUnknown(board.shareOfSales) ? <span className="mx-note" data-testid="costs-share">{pct1(board.shareOfSales.value as number)} of sales {compare ? <ChangeChip metric={board.shareOfSales} format={pct1} /> : null}</span> : null}
        </div>
        <div className="mx-stackedbar" role="img" aria-label={`Parts of total costs: ${board.parts.map((p) => `${p.label} ${isUnknown(p.metric) ? "unknown" : egp(p.metric.value as number)}`).join(", ")}`}>
          {board.parts.map((p) => (p.metric.value ? <span key={p.key} data-part={p.key} style={{ inlineSize: width(p.metric.value), background: colorOf(p.key) }} /> : null))}
          {board.returnFees?.value ? <span data-part="return-fees" style={{ inlineSize: width(board.returnFees.value), background: "var(--mx-danger)" }} /> : null}
        </div>
        <ul className="mx-costparts" data-testid="costs-parts" aria-label="Parts of total costs">
          {board.parts.map((p) => (
            <li key={p.key} data-part={p.key} data-value={p.metric.value ?? ""}>
              <span className="mx-swatch" style={{ background: colorOf(p.key) }} aria-hidden="true" />
              <span className="mx-costparts-name">{p.label}</span>
              <span className="mx-costparts-val">{isUnknown(p.metric) ? <UnknownValue /> : egp(p.metric.value as number)}</span>
              <span className="mx-costparts-share">{p.share === null ? "" : `${pct1(p.share)} of sales`}</span>
              {compare ? <ChangeChip metric={p.metric} format={egp} /> : null}
            </li>
          ))}
        </ul>
        {board.returnFees ? (
          <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="costs-return-fees" data-value={board.returnFees.value ?? ""}>
            Courier fees on returned parcels, shown apart: {isUnknown(board.returnFees) ? <UnknownValue /> : egp(board.returnFees.value as number)} {compare ? <ChangeChip metric={board.returnFees} format={egp} /> : null}
            {live && isUnknown(board.returnFees) ? <Link className="mx-card-link" href="/app/finance?tab=expenses&view=settings&part=returns">Check these returns</Link> : null}
          </p>
        ) : null}
      </Card>
      <Card title="Cost per order" money>
        <div className="mx-costs-head" data-testid="costs-per-order-total">
          <strong className="mx-costs-value">{isUnknown(board.perOrder.total) ? <UnknownValue /> : egp(board.perOrder.total.value as number)}</strong>
          {compare ? <ChangeChip metric={board.perOrder.total} format={egp} showEmpty /> : null}
          <span className="mx-note">per order, all costs</span>
        </div>
        <CompareBars format={egp} ariaLabel="Cost per order by part" rows={compare ? board.perOrder.parts : board.perOrder.parts.map((p) => ({ ...p, metric: { ...p.metric, previous: null, change: null } }))} />
      </Card>
    </div>
  );
}

/** The what-if panel (AHM-296). It starts collapsed; until the backend sends the inputs and results it says so. */
export function WhatIfPanel() {
  return (
    <CollapsibleSection id="money-what-if" index={1} title="What if" defaultOpen={false}>
      <div data-testid="what-if">
        <EmptyState title="Not available yet" description="Break-even ROAS on collected money, the most you can pay per order and profit at today's spend appear here once Metrico can work them out from your real numbers." />
      </div>
    </CollapsibleSection>
  );
}

"use client";

import { guardMoney } from "@/shared/lib/money-access";
import { Card, EmptyState } from "@/shared/design-system";
import { ChangeChip, CollapsibleSection, CompareBars, isUnknown } from "@/shared/design-system/kit";
import type { CostBoard } from "@/modules/demo-data/types";
import "./costs-row.css";

const egp = guardMoney((n: number) => `EGP ${Math.round(n).toLocaleString("en-US")}`);
const pct1 = (n: number) => `${Number(n.toFixed(1))}%`;
const COLORS = ["var(--mx-chart-1)", "var(--mx-chart-2)", "var(--mx-chart-3)", "var(--mx-chart-4)", "var(--mx-chart-5)", "var(--mx-border-strong)"];

/* Money, top (AHM-322): total costs with one stacked bar and the % of sales, next to cost per order by part. Costs colour an increase as bad (goodWhen down).
   The parts and the returned-parcel fees are the server's own numbers and add up to the total. */
export function CostsRow({ board }: { board: CostBoard }) {
  const segments = [...board.parts.map((p) => ({ key: p.key, label: p.label, metric: p.metric, share: p.share })), ...(board.returnFees ? [{ key: "return-fees", label: "Courier fees on returned parcels", metric: board.returnFees, share: board.total.value ? ((board.returnFees.value ?? 0) / board.total.value) * 100 : null }] : [])];
  return (
    <div className="mx-grid mx-grid-2" data-testid="costs-row">
      <Card title="Total costs" money>
        <div className="mx-costs-head" data-testid="costs-total">
          <strong className="mx-costs-value">{isUnknown(board.total) ? "Unknown" : egp(board.total.value as number)}</strong>
          <ChangeChip metric={board.total} format={egp} showEmpty />
          {!isUnknown(board.shareOfSales) ? <span className="mx-note" data-testid="costs-share">{pct1(board.shareOfSales.value as number)} of sales <ChangeChip metric={board.shareOfSales} format={pct1} /></span> : null}
        </div>
        <div className="mx-stackedbar" role="img" aria-label={`Parts of total costs: ${board.parts.map((p) => `${p.label} ${p.share === null ? "unknown" : pct1(p.share)}`).join(", ")}`}>
          {board.parts.map((p, i) => (p.share && p.share > 0 ? <span key={p.key} data-part={p.key} style={{ inlineSize: `${p.share}%`, background: COLORS[i % COLORS.length] }} /> : null))}
          {board.returnFees && board.total.value ? <span data-part="return-fees" style={{ inlineSize: `${((board.returnFees.value ?? 0) / board.total.value) * 100}%`, background: COLORS[5] }} /> : null}
        </div>
        <ul className="mx-costparts" data-testid="costs-parts" aria-label="Parts of total costs">
          {board.parts.map((p, i) => (
            <li key={p.key} data-part={p.key} data-value={p.metric.value ?? ""}>
              <span className="mx-swatch" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
              <span className="mx-costparts-name">{p.label}</span>
              <span className="mx-costparts-val">{isUnknown(p.metric) ? "Unknown" : egp(p.metric.value as number)}</span>
              <span className="mx-costparts-share">{p.share === null ? "" : pct1(p.share)}</span>
              <ChangeChip metric={p.metric} format={egp} />
            </li>
          ))}
        </ul>
        {board.returnFees ? (
          <p className="mx-note" style={{ margin: "var(--mx-space-2) 0 0" }} data-testid="costs-return-fees" data-value={board.returnFees.value ?? ""}>
            Courier fees on returned parcels, shown apart: {isUnknown(board.returnFees) ? "Unknown" : egp(board.returnFees.value as number)} <ChangeChip metric={board.returnFees} format={egp} />
          </p>
        ) : null}
      </Card>
      <Card title="Cost per order" money>
        <div className="mx-costs-head" data-testid="costs-per-order-total">
          <strong className="mx-costs-value">{isUnknown(board.perOrder.total) ? "Unknown" : egp(board.perOrder.total.value as number)}</strong>
          <ChangeChip metric={board.perOrder.total} format={egp} showEmpty />
          <span className="mx-note">per order, all costs</span>
        </div>
        <CompareBars format={egp} ariaLabel="Cost per order by part" rows={board.perOrder.parts} />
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

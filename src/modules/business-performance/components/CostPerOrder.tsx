"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, EmptyState, PreviewDataBadge } from "@/shared/design-system";
import { MoneyGate, useCanViewMoney } from "@/shared/components/MoneyGate";
import { useAreaData } from "@/modules/demo-data/useAreaData";
import { guardMoney } from "@/shared/lib/money-access";
import type { CostPerOrderResponse } from "../cost-per-order.api";
import { basisLabel, changeLine, componentRows, groupRows, headline, moneyText } from "../cost-per-order.model";

/* Cost per delivered order: the same costs the Money statement adds up, divided by the orders that were delivered, so parcels that came back make the delivered ones
   dearer. The card shows what the server worked out and never works anything out itself. A value that is not fully known shows the known part as "known so far", with what is
   missing; with nothing delivered it says so. Delivery is Assumed (Shopify says fulfilled) until a courier confirms it. */

function useCostPerOrder() {
  return useAreaData<CostPerOrderResponse>("money", (c, range, comparison) => c.costPerOrder(range, Boolean(comparison)));
}

function Figure({ d }: { d: CostPerOrderResponse }) {
  const fmt = guardMoney((n: number) => moneyText(n, d.currency));
  const h = headline(d.total, fmt);
  const basis = basisLabel(d.basis.deliveredBasis);
  return (
    <>
      <div className="mx-row" style={{ alignItems: "baseline", gap: "var(--mx-space-3)", flexWrap: "wrap" }}>
        <strong style={{ fontSize: "var(--mx-text-kpi)" }} data-testid="cpo-figure" data-state={d.total.state}>{h.kind === "none" ? <span className="mx-unknown" data-value-state="unknown">{h.text}</span> : h.text}</strong>
        <Badge tone={basis.tone}>{basis.label}</Badge>
      </div>
      {h.caption ? <p className="mx-note" style={{ margin: 0 }} data-testid="cpo-missing">{h.caption}</p> : null}
      <p className="mx-note" style={{ margin: 0 }} data-testid="cpo-basis">{d.basis.delivered} {d.total.deliveredOrders.toLocaleString("en-US")} of {d.total.orders.toLocaleString("en-US")} orders counted as delivered.</p>
    </>
  );
}

function CardBody({ d, isDemo }: { d: CostPerOrderResponse; isDemo: boolean }) {
  const fmt = guardMoney((n: number) => moneyText(n, d.currency));
  const change = changeLine(d.comparison, fmt);
  const showParts = d.total.state !== "NO_DELIVERED_ORDERS";
  const components = showParts ? componentRows(d.total, fmt) : [];
  return (
    <div className="mx-stack" data-testid="cost-per-order" data-demo={isDemo ? "true" : undefined}>
      <Figure d={d} />
      {change ? <p className="mx-note" style={{ margin: 0 }} data-testid="cpo-change" data-tone={change.tone}>{change.text}</p> : null}
      <p className="mx-note" style={{ margin: 0 }}>{d.basis.formula}</p>
      {showParts ? (
        <div className="mx-table-wrap">
          <table className="mx-table" data-testid="cpo-components">
            <caption className="mx-visually-hidden">Cost per delivered order by cost</caption>
            <thead><tr><th scope="col">Cost</th><th scope="col" data-align="end">Per delivered order</th><th scope="col" data-align="end">Known in total</th></tr></thead>
            <tbody>
              {components.map((c) => (
                <tr key={c.key} data-component={c.key} data-state={c.state}>
                  <th scope="row">{c.label}{c.why ? <span className="mx-note" style={{ display: "block", fontWeight: 400, textTransform: "none", letterSpacing: "normal" }}>{c.why}</span> : null}</th>
                  <td data-align="end">{c.perOrder ?? <span className="mx-unknown" data-value-state="unknown">Unknown</span>}</td>
                  <td data-align="end">{c.known}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <GroupTable title="By region" rows={groupRows(d.byRegion, fmt)} testId="cpo-regions" />
      <GroupTable title="By product" rows={groupRows(d.byProduct, fmt)} testId="cpo-products" />
      <p className="mx-note" style={{ margin: 0 }}>A product that shares an order with others is charged its part of the parcel, not all of it.</p>
      {d.dataQuality.map((q) => <p key={q.code} className="mx-note" style={{ margin: 0 }} data-quality={q.code}>{q.message}</p>)}
    </div>
  );
}

function GroupTable({ title, rows, testId }: { title: string; rows: ReturnType<typeof groupRows>; testId: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="mx-table-wrap">
      <table className="mx-table" data-testid={testId}>
        <caption className="mx-table-caption" style={{ captionSide: "top", textAlign: "start", fontWeight: 600 }}>{title}</caption>
        <thead><tr><th scope="col">{title.replace("By ", "").replace(/^./, (c) => c.toUpperCase())}</th><th scope="col" data-align="end">Delivered orders</th><th scope="col" data-align="end">Cost per delivered order</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-group={r.key}>
              <th scope="row">{r.label}{r.fewOrders ? <> <Badge tone="neutral">Few orders</Badge></> : null}</th>
              <td data-align="end">{r.delivered}</td>
              <td data-align="end">{r.none ? <span className="mx-unknown" data-value-state="unknown">{r.figure}</span> : r.figure}{r.partial && r.missing ? <span className="mx-note" style={{ display: "block", textTransform: "none" }}>Not counted yet: {r.missing}</span> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardInner({ onRetry }: { onRetry: () => void }) {
  const { data, error, loading, isDemo } = useCostPerOrder();
  const actions = isDemo ? <PreviewDataBadge /> : undefined;
  return (
    <Card title="Cost per delivered order" actions={actions} money>
      {error ? <EmptyState title="Could not load cost per delivered order" description="Metrico could not read it. Try again, or contact support if it keeps happening." action={<Button onClick={onRetry}>Try again</Button>} />
        : loading || !data ? <p className="mx-note" role="status" style={{ margin: 0 }}>Loading…</p>
        : <CardBody d={data} isDemo={isDemo} />}
    </Card>
  );
}

/** The full card, for the Delivery tab. A role that may not see money gets the plain Not available state. */
export function CostPerOrderCard() {
  const [attempt, setAttempt] = useState(0);
  return (
    <MoneyGate title="Cost per delivered order" what="what each delivered order costs to ship, collect and take back">
      <CardInner key={attempt} onRetry={() => setAttempt(attempt + 1)} />
    </MoneyGate>
  );
}

function LineInner() {
  const { data, error, loading, isDemo } = useCostPerOrder();
  if (error || loading || !data) return null;
  const fmt = guardMoney((n: number) => moneyText(n, data.currency));
  const h = headline(data.total, fmt);
  const basis = basisLabel(data.basis.deliveredBasis);
  return (
    <p className="mx-note" style={{ margin: 0 }} data-testid="cpo-money-line" data-demo={isDemo ? "true" : undefined}>
      <strong>Cost per delivered order:</strong> {h.kind === "none" ? <span className="mx-unknown" data-value-state="unknown">{h.text}</span> : h.text} <Badge tone={basis.tone}>{basis.label}</Badge>{h.caption ? <> {h.caption}</> : null} <Link className="mx-card-link" href="/app/orders?tab=delivery">See the split on Delivery</Link>
    </p>
  );
}

/** One line for the Money screen. It stays out of the way: nothing is shown while it loads or when it cannot be read. */
export function CostPerOrderLine() {
  const allowed = useCanViewMoney();
  return allowed ? <LineInner /> : null;
}

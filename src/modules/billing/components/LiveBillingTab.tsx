"use client";

import { useState } from "react";
import { Badge, Button, Card, EmptyState } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RESTRICTED_TEXT } from "@/shared/lib/money-access";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { openShopifyPlan } from "@/modules/shopify/shopify-app";
import { getTeam, type Team } from "@/modules/team/team.api";
import { seatsDetail, seatsText } from "@/modules/team/team.model";
import { getBillingPortal, getBillingState, type BillingState } from "../billing.api";
import { currentPlan, statusLine, usd, whatProAdds } from "../billing-tab.model";
import "./billing-tab.css";
import { PLAN_FEATURES } from "../plan-content";

/* The store's real plan: what it is, what it costs (from the plans the server sends), where the subscription stands, what it includes, seats used and what the other plan adds.
   Shopify handles payment and plan changes: Metrico never creates a charge. A role that cannot see money gets no prices or plan cards. */
export function LiveBillingTab({ storeId }: { storeId: string }) {
  const canSeePrices = useCanViewMoney();
  const billing = useApiResource(`billing-tab:${storeId}`, () => getBillingState(storeId, { fresh: true }));
  const team = useApiResource(`billing-tab-team:${storeId}`, () => getTeam(storeId));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  async function manage() {
    setBusy(true); setProblem(null); setMessage(null);
    try {
      const portal = await getBillingPortal(storeId);
      if (portal.url) openShopifyPlan(portal.url); else setMessage(portal.message);
    } catch (e) { setProblem(e instanceof Error ? e.message : "Plan management could not be opened."); } finally { setBusy(false); }
  }
  if (!canSeePrices) return <p className="mx-note" role="status" data-testid="billing-restricted">Plan and billing: {RESTRICTED_TEXT}. Ask an owner or admin about your plan.</p>;
  // A failed fresh read must not present a cached plan as confirmed.
  if (billing.error) return <EmptyState title="Your subscription could not be confirmed" description={billing.error} action={<Button onClick={() => void billing.reload()}>Try again</Button>} />;
  const b = billing.data;
  if (!b) return <EmptyState title="Loading your subscription…" />;
  return <BillingView state={b} seats={team.data ?? null} seatsError={team.error} busy={busy} message={message} problem={problem} onManage={() => void manage()} onRefresh={() => void billing.reload()} refreshing={billing.loading} />;
}

/** The plan cards for one subscription state: shared by the real Billing tab and the demo preview, so they cannot drift apart. */
export function BillingView({ state: b, seats, seatsError = null, busy = false, message = null, problem = null, onManage, onRefresh, refreshing = false, testid = "live-billing" }: { state: BillingState; seats: Team | null; seatsError?: string | null; busy?: boolean; message?: string | null; problem?: string | null; onManage: () => void; onRefresh: () => void; refreshing?: boolean; testid?: string }) {
  const plan = currentPlan(b);
  const status = statusLine(b);
  const adds = whatProAdds(b);
  const team = { data: seats, error: seatsError };
  return (
    <div className="mx-stack" data-testid={testid}>
      <Card title="Your plan">
        <p style={{ margin: 0 }}><strong className="mx-plan-name" data-testid="billing-plan">{plan.name}</strong> <Badge tone={status.tone}>{status.label}</Badge></p>
        <p style={{ margin: 0 }} data-testid="billing-price">{plan.price ?? <span className="mx-unknown" data-value-state="unknown">Price unknown</span>}</p>
        <p className="mx-note" style={{ margin: 0 }} data-testid="billing-status">{status.text}</p>
        <p className="mx-note" style={{ margin: 0 }}>Shopify handles payment and plan changes. Eligible stores get a 14-day trial, and Shopify confirms the charge before you approve it.</p>
        <div className="mx-row">
          <Button onClick={onManage} disabled={busy}>{busy ? "Opening…" : b.accessActive ? "Manage plan in Shopify" : "Choose plan in Shopify"}</Button>
          <Button variant="ghost" onClick={onRefresh} disabled={refreshing}>Refresh subscription</Button>
        </div>
        {message ? <p role="status" className="mx-note" style={{ margin: 0 }}>{message}</p> : null}
        {problem ? <p role="alert" className="mx-form-errors" style={{ margin: 0 }}>{problem}</p> : null}
      </Card>
      {b.plans.length ? (
        <Card title="Plans">
          <ul className="mx-plan-tiles" data-testid="billing-plans">
            {b.plans.map((p) => (
              <li key={p.code} data-plan={p.code}>
                <strong>{p.name}</strong> {p.code === plan.code ? <Badge tone="info">Current plan</Badge> : null}
                <span style={{ display: "block" }}>{usd(p.monthlyUsd)} every 30 days</span>
              </li>
            ))}
          </ul>
          <p className="mx-note" style={{ margin: 0 }}>Prices are what Shopify charges. A trial, if you are eligible, is confirmed by Shopify.</p>
        </Card>
      ) : null}
      <Card title="What your plan includes">
        <ul className="mx-checklist" data-columns="2" data-testid="billing-includes">{PLAN_FEATURES[plan.code].map((f) => <li key={f}>{f}</li>)}</ul>
        {adds.length ? (
          <div className="mx-pro-adds" data-testid="billing-pro-adds">
            <h3>What Pro adds</h3>
            <ul className="mx-checklist" data-columns="2">{adds.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        ) : null}
      </Card>
      <Card title="Seats">
        {team.data ? (
          <>
            <p style={{ margin: 0 }} data-testid="billing-seats"><strong>{seatsText(team.data.seats)}</strong></p>
            {team.data.seats.limit ? <div className="mx-seat-track" data-over={team.data.seats.overLimit || undefined} aria-hidden="true"><span style={{ inlineSize: `${Math.min(100, (team.data.seats.used / team.data.seats.limit) * 100)}%` }} /></div> : null}
            <p className="mx-note" style={{ margin: 0 }}>{seatsDetail(team.data.seats)} Manage people on the Team tab. Going down a plan deletes nothing: the owner chooses who keeps a seat.</p>
          </>
        ) : team.error ? <p className="mx-note" style={{ margin: 0 }}>Seats could not be read ({team.error}).</p> : <p className="mx-note" style={{ margin: 0 }}>Loading seats…</p>}
      </Card>
    </div>
  );
}

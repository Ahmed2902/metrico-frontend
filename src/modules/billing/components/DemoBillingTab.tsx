"use client";

import { useState } from "react";
import { Badge } from "@/shared/design-system";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RESTRICTED_TEXT } from "@/shared/lib/money-access";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useSession } from "@/modules/session/SessionProvider";
import { getBillingState } from "../billing.api";
import { DEMO_BILLING_KINDS, FALLBACK_PLANS, demoBillingState, type DemoBillingKind } from "../demo-billing";
import { BillingView } from "./LiveBillingTab";

/* The Billing tab on demo data: the same cards as the real tab, for each state a store can be in. The server does not serve demo billing, so the states are built here from the
   real plans (their price and flags). Nothing changes your subscription. */
export function DemoBillingTab({ seatsUsed }: { seatsUsed: number }) {
  const { store } = useSession();
  const canSeePrices = useCanViewMoney();
  const real = useApiResource(store?.id ? `demo-billing-plans:${store.id}` : null, () => getBillingState(store!.id));
  const [kind, setKind] = useState<DemoBillingKind>("essentials");
  if (!canSeePrices) return <p className="mx-note" role="status" data-testid="billing-restricted">Plan and billing: {RESTRICTED_TEXT}. Ask an owner or admin about your plan.</p>;
  const plans = real.data?.plans?.length ? real.data.plans : FALLBACK_PLANS;
  const state = demoBillingState(kind, plans);
  const limit = state.effectivePlan === "PRO" ? 10 : 3;
  return (
    <div className="mx-stack" data-testid="demo-billing">
      <div className="mx-row">
        <label className="mx-filter-field"><span>Show the plan as</span>
          <select aria-label="Plan state" value={kind} onChange={(e) => setKind(e.target.value as DemoBillingKind)}>{DEMO_BILLING_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select>
        </label>
        <Badge tone="neutral">demo preview</Badge>
      </div>
      <BillingView state={state} seats={{ members: [], invitations: [], seats: { plan: state.effectivePlan, limit, used: seatsUsed, members: seatsUsed, invited: 0, available: Math.max(0, limit - seatsUsed), overLimit: seatsUsed > limit } }} onManage={() => undefined} onRefresh={() => undefined} testid="demo-billing-view" />
      <p className="mx-note" style={{ margin: 0 }}>These are example states. Plan changes and payment happen in Shopify, and nothing here changes your subscription.</p>
    </div>
  );
}

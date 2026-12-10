"use client";

import { PLAN_FEATURES } from "../plan-content";
import { useState } from "react";
import {
  getBillingPortal,
  getBillingState,
} from "../billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { openShopifyPlan } from "@/modules/shopify/shopify-app";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
import { RESTRICTED_TEXT } from "@/shared/lib/money-access";

export function BillingScreen() {
  const { store } = useSession();
  const canSeePrices = useCanViewMoney();
  const billing = useApiResource(
    store ? `billing-page:${store.id}` : null,
    () => getBillingState(store!.id, { fresh: true }),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function managePlan() {
    if (!store) return;
    setBusy(true);
    setActionError(null);
    setMessage(null);
    try {
      const portal = await getBillingPortal(store.id);
      if (portal.url) openShopifyPlan(portal.url);
      else setMessage(portal.message);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  // A failed fresh verification must not present cached access as confirmed.
  const data = billing.error ? null : billing.data;
  return (
    <div className="feature-page settings-page">
      <PageHeader
        eyebrow="Subscription"
        title="Plan & billing"
        description="Choose the plan that fits your brand. Shopify handles payment and plan changes."
      />
      {!data && billing.loading ? (
        <StatePanel title="Loading your subscription…" />
      ) : null}
      {billing.error ? (
        <StatePanel
          tone="error"
          title="Your subscription could not be confirmed."
          description={billing.error}
          action={
            <div className="flex flex-wrap gap-3">
              <button
                className="secondary-button"
                disabled={billing.loading}
                onClick={() => void billing.reload()}
              >
                Retry billing
              </button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => void managePlan()}
              >
                {busy ? "Opening…" : "Manage plan in Shopify"}
              </button>
            </div>
          }
        />
      ) : null}
      {/* Recovery actions must report failures even when billing verification has no data. */}
      {message ? <p role="status">{message}</p> : null}
      {actionError ? <p role="alert">{actionError}</p> : null}
      {data ? (
        <>
          <section className="surface-card settings-card">
            <h2>
              {data.accessActive
                ? data.trial.active
                  ? "Your trial is active"
                  : `${data.selectedPlan === "PRO" ? "Pro" : "Essentials"} is active`
                : "Choose a plan to get started"}
            </h2>
            <p>
              {data.trial.active
                ? `Your selected plan’s trial ends ${new Date(data.trial.endsAt).toLocaleDateString()}. Shopify confirms when billing starts.`
                : data.accessActive
                  ? "Your store has access to the features in your current plan."
                  : "You can review plans without a charge. Shopify asks you to approve the selected subscription."}
            </p>
            {data.currentPeriodEndsAt && !data.trial.active ? (
              <p>
                Current period ends{" "}
                {new Date(data.currentPeriodEndsAt).toLocaleDateString()}.
              </p>
            ) : null}
            {data.cancelAtEndOfCycle ? (
              <p role="status">
                Your subscription is scheduled to end at the close of this
                billing period.
              </p>
            ) : null}
            <p>
              Eligible stores receive a 14-day trial. Shopify confirms
              eligibility, taxes, renewal and the exact charge before approval.
              Returning stores may not receive another trial.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => void managePlan()}
              >
                {busy
                  ? "Opening…"
                  : data.accessActive
                    ? "Manage plan in Shopify"
                    : "Choose plan in Shopify"}
              </button>
              <button
                className="secondary-button"
                disabled={billing.loading}
                onClick={() => void billing.reload()}
              >
                Refresh subscription
              </button>
            </div>
          </section>
          {/* Prices and plan cards are money: a role that cannot see money gets the plain state, not a price. */}
          {!canSeePrices ? <p className="mx-note" role="status" data-testid="plans-restricted">Plans and prices: {RESTRICTED_TEXT}. Ask an owner or admin about your plan.</p> : null}
          <div className="settings-grid">
            {canSeePrices ? data.plans.map((plan) => (
              <section className="surface-card settings-card" key={plan.code}>
                <h2>{plan.name}</h2>
                <p>
                  <strong>${plan.monthlyUsd.toFixed(2)} USD</strong> / 30 days
                </p>
                <ul>{PLAN_FEATURES[plan.code].map((feature) => <li key={feature}>{feature}</li>)}</ul>
              </section>
            )) : null}
          </div>

        </>
      ) : null}
      <section className="surface-card settings-card">
        <h2>Cancellation, privacy & support</h2>
        <p>
          Manage available plan changes in Shopify. To stop using Metrico and
          cancel its Shopify subscription, uninstall it from Shopify Admin →
          Settings → Apps and sales channels. Deleting a connected ad account in
          Metrico does not cancel your subscription.
        </p>
        <p>Need help with a charge or a customer privacy request?</p>
        <nav
          aria-label="Billing and privacy support"
          className="flex flex-wrap gap-4"
        >
          {[
            ["Support", "/contact"],
            ["Privacy policy", "/privacy"],
            ["Terms", "/terms"],
            ["Refund policy", "/refund-policy"],
            ["Data deletion", "/data-deletion"],
          ].map(([label, href]) => (
            <a href={href} target="_blank" rel="noopener noreferrer" key={href}>
              {label}
            </a>
          ))}
        </nav>
      </section>
    </div>
  );
}

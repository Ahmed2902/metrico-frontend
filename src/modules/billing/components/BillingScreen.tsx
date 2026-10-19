"use client";

import Link from "next/link";
import { launchFeatures } from "@/shared/config/features";
import { useState } from "react";
import {
  getBillingPortal,
  getBillingState,
  selectEssentialsAdProvider,
  type BillingAdProvider,
} from "../billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { openShopifyPlan } from "@/modules/shopify/shopify-app";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";

export function BillingScreen() {
  const { store } = useSession();
  const billing = useApiResource(
    store ? `billing-page:${store.id}` : null,
    () => getBillingState(store!.id, { fresh: true }),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";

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

  async function chooseChannel(provider: BillingAdProvider) {
    if (!store) return;
    setBusy(true);
    setActionError(null);
    try {
      await selectEssentialsAdProvider(store.id, provider);
      await billing.reload();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const data = billing.data;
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
            <button
              className="secondary-button"
              onClick={() => void billing.reload()}
            >
              Retry billing
            </button>
          }
        />
      ) : null}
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
                ? `You have Pro features until ${new Date(data.trial.endsAt).toLocaleDateString()}. After the trial, your selected plan applies.`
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
              {canManage ? (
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
              ) : (
                <p>
                  Ask your store owner to manage the subscription in Shopify.
                </p>
              )}
              <button
                className="secondary-button"
                disabled={billing.loading}
                onClick={() => void billing.reload()}
              >
                Refresh subscription
              </button>
            </div>
            {message ? <p role="status">{message}</p> : null}
            {actionError ? <p role="alert">{actionError}</p> : null}
          </section>
          <div className="settings-grid">
            {data.plans.map((plan) => (
              <section className="surface-card settings-card" key={plan.code}>
                <h2>{plan.name}</h2>
                <p>
                  <strong>${plan.monthlyUsd.toFixed(2)} USD</strong> / 30 days
                </p>
                <ul>
                  <li>
                    {plan.maxAdChannels == null
                      ? "All supported advertising channels"
                      : "One supported advertising channel"}
                  </li>
                  <li>{plan.recommendationLimit} current recommendations</li>
                  <li>Commerce, inventory and Product × Ads analysis</li>
                  <li>
                    Sales changes, refund cohorts, discounts, basket findings
                    and weekly briefs
                  </li>
                  <li>Session Explorer and read-only MCP</li>
                  {plan.visitorJourneys ? (
                    <li>Visitor journeys and advanced attribution</li>
                  ) : null}
                </ul>
              </section>
            ))}
          </div>
          {data.accessActive && data.effectivePlan === "ESSENTIALS" ? (
            <section className="surface-card settings-card">
              <h2>Your Essentials advertising channel</h2>
              <p>
                Choose one connected channel to use with Essentials. Other
                connections remain saved.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {(
                  [
                    ["META", "Meta"],
                    ["TIKTOK", "TikTok"],
                    ["GOOGLE_ADS", "Google Ads"],
                  ] as const
                )
                  .filter(
                    ([provider]) =>
                      launchFeatures.googleAds || provider !== "GOOGLE_ADS",
                  )
                  .map(([provider, label]) => (
                    <button
                      className="secondary-button"
                      aria-pressed={data.essentialsAdProvider === provider}
                      disabled={!canManage || busy}
                      key={provider}
                      onClick={() => void chooseChannel(provider)}
                    >
                      {label}
                    </button>
                  ))}
              </div>
              <Link href="/app/integrations">Manage connected channels</Link>
            </section>
          ) : null}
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

"use client";

import Link from "next/link";
import { openShopifyPlan } from "@/modules/shopify/shopify-app";
import { useState } from "react";
import { getGoogleAdsStatus } from "@/modules/advertising/advertising.api";
import type { IntegrationSummary } from "@/modules/advertising/advertising.types";
import { getBillingPortal, getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, relativeTime } from "@/shared/lib/format";

export function SettingsScreen() {
  const { user, store } = useSession();
  const integrations = useStoreResource<{ integrations: IntegrationSummary }>(store ? "/integrations" : null);
  const billing = useApiResource(
    store ? `settings-billing:${store.id}` : null,
    ({ fresh }) => getBillingState(store!.id, { fresh }),
  );
  const googleAds = useApiResource(
    store && launchFeatures.googleAds ? `settings-google-ads:${store.id}` : null,
    () => getGoogleAdsStatus(store!.id),
  );
  const [billingActionLoading, setBillingActionLoading] = useState(false);
  const [billingActionMessage, setBillingActionMessage] = useState<string | null>(null);
  const [billingActionError, setBillingActionError] = useState<string | null>(null);

  if (!store) {
    return (
      <div className="feature-page v1-settings-page settings-page">
        <PageHeader eyebrow="Workspace" title="Settings" description="Store configuration, evidence readiness, subscription state, and decision boundaries." />
        <StatePanel title="No store is selected." />
      </div>
    );
  }

  const activeStoreId = store.id;
  const providerState = integrations.data?.integrations;
  const canManageBilling = store.role === "OWNER" || store.role === "ADMIN";

  async function openBillingPortal() {
    setBillingActionLoading(true);
    setBillingActionMessage(null);
    setBillingActionError(null);
    try {
      const portal = await getBillingPortal(activeStoreId);
      if (portal.url) {
        openShopifyPlan(portal.url);
        return;
      }
      setBillingActionMessage(portal.message);
    } catch (error) {
      setBillingActionError(errorMessage(error));
    } finally {
      setBillingActionLoading(false);
    }
  }

  return (
    <div className="feature-page v1-settings-page settings-page">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Store configuration, evidence readiness, subscription state, and deterministic decision boundaries."
        actions={<Link className="secondary-button" href="/app/integrations">Manage connections</Link>}
      />

      <section className="v1-settings-launch-grid">
        <Link href="/app/settings/inventory" className="v1-settings-launch-card">
          <span>Inventory planning</span><strong>Set inventory trust and planning thresholds.</strong><p>Controls when current Shopify stock and observed velocity can influence deterministic inventory guidance.</p><small>Configure →</small>
        </Link>
        <Link href="/app/settings/data-quality" className="v1-settings-launch-card">
          <span>Data quality</span><strong>Review evidence readiness.</strong><p>History, freshness, account scope, mapping and economics coverage in one place.</p><small>Inspect →</small>
        </Link>
      </section>

      <div className="settings-grid">
        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Plan & billing</span><h2>Metrico subscription</h2><Link href="/app/billing">View plans, trial and billing support</Link></div>{billing.data ? <StatusBadge status={billing.data.status} tone={billingTone(billing.data.status)} /> : null}</div>
          {billing.loading && !billing.data ? <StatePanel title="Loading subscription state…" /> : null}
          {billing.error && !billing.data ? <StatePanel tone="error" title="Subscription state could not be loaded." description={billing.error} action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry</button>} /> : null}
          {billing.data ? (
            <>
              <dl className="settings-list">
                <div><dt>Effective plan</dt><dd>{planName(billing.data.effectivePlan, billing.data.plans)}</dd></div>
                <div><dt>Selected plan</dt><dd>{planName(billing.data.selectedPlan, billing.data.plans)}</dd></div>
                <div><dt>Billing provider</dt><dd>{billing.data.provider === "SHOPIFY" ? "Shopify App Pricing" : "Pre-launch internal trial"}</dd></div>
                <div><dt>Access</dt><dd>{billing.data.accessActive ? "Active" : "Inactive"}</dd></div>
                <div><dt>Trial</dt><dd>{billing.data.trial.active ? `Active · ends ${relativeTime(billing.data.trial.endsAt)}` : "Not active"}</dd></div>
                <div><dt>Billing cycle</dt><dd>{billing.data.currentPeriodEndsAt ? `Ends ${relativeTime(billing.data.currentPeriodEndsAt)}` : "—"}</dd></div>
                <div><dt>Provider verification</dt><dd>{billing.data.verification.source === "SHOPIFY_PARTNER_API" ? `Shopify · ${billing.data.verification.stale ? "stale" : "verified"} ${billing.data.verification.lastVerifiedAt ? relativeTime(billing.data.verification.lastVerifiedAt) : ""}`.trim() : "Internal"}</dd></div>
              </dl>
              <div className="preference-grid">
                <div><span>Ad channels</span><strong>{billing.data.entitlements.maxAdChannels == null ? "Unlimited" : formatNumber(billing.data.entitlements.maxAdChannels)}</strong><small>{billing.data.effectivePlan === "ESSENTIALS" ? "Essentials uses one connected advertising channel." : "Pro can use all supported connected advertising channels."}</small></div>
                <div><span>Decision feed</span><strong>{formatNumber(billing.data.entitlements.recommendationLimit)}</strong><small>Maximum active findings exposed by the current plan.</small></div>
                <div><span>Visitor journeys</span><strong>{billing.data.entitlements.visitorJourneys ? "Included" : "Upgrade required"}</strong><small>Cross-session pseudonymous journey analysis.</small></div>
                <div><span>Advanced attribution</span><strong>{billing.data.entitlements.advancedAttribution ? "Included" : "Upgrade required"}</strong><small>Path and mapping-evidence analysis remains source-labelled and observational.</small></div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button className="secondary-button" type="button" disabled={billing.loading} onClick={() => void billing.reload()}>{billing.loading ? "Refreshing…" : "Refresh billing"}</button>
                {canManageBilling ? <button className="primary-button" type="button" disabled={billingActionLoading} onClick={() => void openBillingPortal()}>{billingActionLoading ? "Opening…" : billing.data.provider === "SHOPIFY" ? "Manage plan in Shopify" : "Open plan setup"}</button> : <span className="data-footnote compact">Only a store owner or admin can manage the subscription.</span>}
              </div>
              {billingActionMessage ? <p className="data-footnote compact" role="status">{billingActionMessage}</p> : null}
              {billingActionError ? <p className="data-footnote compact" role="alert">{billingActionError}</p> : null}
              {billing.data.cancelAtEndOfCycle ? <p className="data-footnote compact">Shopify reports that this subscription will cancel at the end of the current billing cycle.</p> : null}
            </>
          ) : null}
        </section>

        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Commerce</span><h2>Shopify store</h2></div><SourceBadge source="SHOPIFY" /></div>
          <dl className="settings-list">
            <div><dt>Store name</dt><dd>{store.name}</dd></div><div><dt>Permanent domain</dt><dd>{store.myshopifyDomain}</dd></div><div><dt>Currency</dt><dd>{store.currencyCode}</dd></div><div><dt>Timezone</dt><dd>{store.ianaTimezone}</dd></div><div><dt>Last Shopify sync</dt><dd>{relativeTime(providerState?.shopify?.lastSyncedAt)}</dd></div>
          </dl>
          <p className="data-footnote compact">Shopify remains the commerce source of truth; provider-attributed revenue stays separately labelled.</p>
        </section>

        <section className="surface-card settings-card">
          <div className="surface-card-head"><div><span>Account</span><h2>Current session</h2></div></div>
          <dl className="settings-list"><div><dt>Name</dt><dd>{user?.name ?? "—"}</dd></div><div><dt>Authentication</dt><dd>Shopify Admin</dd></div><div><dt>Store role</dt><dd>{store.role ?? "—"}</dd></div></dl>
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Sources</span><h2>Connected providers</h2></div>{integrations.loading || (launchFeatures.googleAds && googleAds.loading) ? <StatusBadge status="LOADING" /> : null}</div>
          {integrations.error ? <StatePanel tone="error" title="Provider state could not be loaded." description={integrations.error} /> : (
            <div className="preference-grid settings-provider-grid">
              <div><span>Shopify</span><StatusBadge status={providerState?.shopify?.status ?? "NOT CONNECTED"} /><small>Products, inventory, orders, refunds, and store economics.</small></div>
              <div><span>Meta Ads</span><StatusBadge status={providerState?.meta?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.meta?.adAccounts.length)} selected ad accounts · synced {relativeTime(providerState?.meta?.lastSyncedAt)}</small></div>
              {launchFeatures.tiktok ? <div><span>TikTok</span><StatusBadge status={providerState?.tiktok?.status ?? "NOT CONNECTED"} /><small>{formatNumber(providerState?.tiktok?.advertisers.length)} selected advertisers · synced {relativeTime(providerState?.tiktok?.lastSyncedAt)}</small></div> : null}
              {launchFeatures.googleAds ? <div><span>Google Ads</span><StatusBadge status={googleAds.data?.status ?? "NOT CONNECTED"} /><small>{formatNumber(googleAds.data?.selectedCustomerIds.length)} selected customers · synced {relativeTime(googleAds.data?.lastSyncedAt)}</small></div> : null}
              <div><span>Attribution boundary</span><strong>Source-labelled</strong><small>Provider-attributed value never replaces Shopify commerce truth.</small></div>
            </div>
          )}
          {launchFeatures.googleAds && googleAds.error ? <p className="data-footnote compact">Google Ads connection state is temporarily unavailable; Metrico does not infer it from another provider.</p> : null}
        </section>

        <section className="surface-card settings-card settings-wide-card">
          <div className="surface-card-head"><div><span>Policy</span><h2>Decision behavior</h2></div><StatusBadge status="DETERMINISTIC" tone="info" /></div>
          <div className="preference-grid">
            <div><span>Recommendation source</span><strong>Versioned rules</strong><small>Observed evidence, comparison windows, explicit thresholds, and blockers control findings.</small></div>
            <div><span>Provider writes</span><strong>Tracking setup only</strong><small>Optional tracking-parameter changes require preview and explicit approval. Budgets, bids, targeting, schedules, and delivery stay untouched.</small></div>
            <div><span>ROAS / CPA targets</span><strong>Not configured</strong><small>No merchant target is assumed until a persisted setting exists.</small></div>
            <div><span>Forecasting</span><strong>Disabled</strong><small>Current findings remain historical and deterministic rather than predictive.</small></div>
          </div>
        </section>
      </div>
    </div>
  );
}

function planName(code: string, plans: Array<{ code: string; name: string }>) {
  return plans.find((plan) => plan.code === code)?.name ?? code;
}

function billingTone(status: string) {
  if (status === "ACTIVE" || status === "TRIALING") return "good" as const;
  if (status === "PAST_DUE") return "warn" as const;
  if (status === "CANCELED" || status === "EXPIRED") return "danger" as const;
  return "neutral" as const;
}

"use client";
import { useState } from "react";
import {
  getBillingState,
  getBillingPortal,
  selectEssentialsAdProvider,
} from "@/modules/billing/billing.api";
import { openShopifyPlan } from "@/modules/shopify/shopify-app";
import { useSession } from "@/modules/session/SessionProvider";
import { useWorkspaceTheme } from "@/modules/shell/workspace-theme";
import { useApiResource } from "@/shared/hooks/useApiResource";
import {
  WorkspacePage,
  ReportPanel,
  ReportGrid,
} from "@/shared/components/merchant/Workspace";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { formatDateTime, formatMoney } from "@/shared/lib/format";
import { advertisingProviderOptions } from "@/modules/ads/components/AdvertisingProviderScope";
import type { BillingAdProvider } from "@/modules/billing/billing.api";
export function SettingsScreen() {
  const { store, user } = useSession();
  const { preference, setTheme } = useWorkspaceTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const billing = useApiResource(store ? `billing:${store.id}` : null, () =>
    getBillingState(store!.id, { fresh: true }),
  );
  async function manage() {
    if (!store) return;
    setBusy(true);
    setError(null);
    try {
      const portal = await getBillingPortal(store.id);
      if (portal.url) openShopifyPlan(portal.url);
      else setMessage(portal.message);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Plan management could not be opened.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function choose(provider: BillingAdProvider) {
    if (!store) return;
    setBusy(true);
    setError(null);
    try {
      await selectEssentialsAdProvider(store.id, provider);
      await billing.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Channel could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  if (!store) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";
  const d = billing.data;
  return (
    <WorkspacePage
      title="Settings & billing"
      description="Your plan, store and appearance preferences."
    >
      <ReportPanel
        title="Your plan"
        action={d ? <StatusBadge status={d.status} /> : null}
      >
        {billing.error ? (
          <StatePanel
            tone="error"
            title="Your plan could not be loaded."
            action={
              <button onClick={() => void billing.reload()}>Retry</button>
            }
          />
        ) : null}
        {d ? (
          <>
            <div className="billing-summary">
              <div>
                <h3>
                  {d.plans.find((p) => p.code === d.effectivePlan)?.name ??
                    d.effectivePlan}
                </h3>
                <p>
                  {d.trial.active
                    ? `Trial ends ${formatDateTime(d.trial.endsAt)}`
                    : d.currentPeriodEndsAt
                      ? `Current period ends ${formatDateTime(d.currentPeriodEndsAt)}`
                      : "Managed through Shopify"}
                </p>
                <button
                  className="primary-button"
                  disabled={!canManage || busy}
                  onClick={() => void manage()}
                >
                  {busy ? "Opening…" : "Manage plan in Shopify"}
                </button>
                {d.cancelAtEndOfCycle ? (
                  <p>
                    Your subscription is set to end after the current period.
                  </p>
                ) : null}
              </div>
              <div className="plan-comparison">
                {d.plans.map((plan) => (
                  <div key={plan.code}>
                    <h3>{plan.name}</h3>
                    <strong>
                      {formatMoney(plan.monthlyUsd, "USD")} / month
                    </strong>
                    <ul>
                      <li>
                        {plan.maxAdChannels == null
                          ? "All supported ad channels"
                          : `${plan.maxAdChannels} ad channel`}
                      </li>
                      <li>{plan.recommendationLimit} active recommendations</li>
                      {plan.sessionExplorer ? <li>Session explorer</li> : null}
                      {plan.visitorJourneys ? (
                        <li>Visits across shopping journeys</li>
                      ) : null}
                      {plan.advancedAttribution ? (
                        <li>Advanced attribution</li>
                      ) : null}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            {d.effectivePlan === "ESSENTIALS" && canManage ? (
              <div className="report-toolbar">
                <label>
                  Selected ad channel{" "}
                  <select
                    aria-label="Essentials ad channel"
                    disabled={busy}
                    value={d.essentialsAdProvider ?? ""}
                    onChange={(e) =>
                      void choose(e.target.value as BillingAdProvider)
                    }
                  >
                    <option value="" disabled>
                      Choose channel
                    </option>
                    {advertisingProviderOptions
                      .filter((p) => p.value !== "ALL")
                      .map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            ) : null}
          </>
        ) : billing.loading ? (
          <p className="report-empty">Loading plan…</p>
        ) : null}
        {error ? (
          <p className="report-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="report-note" role="status">
            {message}
          </p>
        ) : null}
        <div className="report-toolbar">
          <button
            className="secondary-button"
            disabled={billing.loading}
            onClick={() => void billing.reload()}
          >
            Refresh billing status
          </button>
        </div>
      </ReportPanel>
      <ReportGrid>
        <ReportPanel title="Store settings">
          <dl className="report-facts">
            <div>
              <dt>Store</dt>
              <dd>{store.name}</dd>
            </div>
            <div>
              <dt>Domain</dt>
              <dd>{store.myshopifyDomain}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{store.currencyCode}</dd>
            </div>
            <div>
              <dt>Timezone</dt>
              <dd>{store.ianaTimezone}</dd>
            </div>
          </dl>
        </ReportPanel>
        <ReportPanel title="Account & appearance">
          <dl className="report-facts">
            <div>
              <dt>Account</dt>
              <dd>{user?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>Store role</dt>
              <dd>{store.role}</dd>
            </div>
            <div>
              <dt>Sign-in</dt>
              <dd>Shopify Admin</dd>
            </div>
          </dl>
          <div className="report-toolbar" role="group" aria-label="Appearance">
            {["light", "dark", "system"].map((value) => (
              <button
                className={
                  preference === value ? "primary-button" : "secondary-button"
                }
                key={value}
                aria-pressed={preference === value}
                onClick={() => setTheme(value as "light" | "dark" | "system")}
              >
                {value === "light"
                  ? "Light"
                  : value === "dark"
                    ? "Dark"
                    : "System"}
              </button>
            ))}
          </div>
        </ReportPanel>
      </ReportGrid>
    </WorkspacePage>
  );
}

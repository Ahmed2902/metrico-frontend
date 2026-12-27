"use client";
import { useState } from "react";
import {
  getBillingState,
  getBillingPortal,
} from "@/modules/billing/billing.api";
import { useCanViewMoney } from "@/shared/components/MoneyGate";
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
import { DemoDataCard } from "./DemoDataCard";
import { NotificationsCard } from "./NotificationsCard";
import { ReportEmailsCard } from "./ReportEmailsCard";
import { PLAN_FEATURES } from "@/modules/billing/plan-content";
export function SettingsScreen({ tabs }: { tabs?: React.ReactNode } = {}) {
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
  const canSeePrices = useCanViewMoney();
  if (!store) return null;
  // A failed fresh read must not display a cached subscription as verified.
  const d = billing.error ? null : billing.data;
  return (
    <WorkspacePage
      title="Settings & billing"
      description="Your plan, store and appearance preferences."
    >
      {tabs}
      <ReportPanel
        title="Your plan"
        action={d ? <StatusBadge status={d.status} /> : null}
      >
        {billing.error ? (
          <StatePanel
            tone="error"
            title="Your plan could not be loaded."
            description="You can retry verification or open Shopify plan management without a confirmed billing read."
            action={
              <div className="flex flex-wrap gap-3">
                <button className="secondary-button" disabled={billing.loading} onClick={() => void billing.reload()}>Retry</button>
                <button className="primary-button" disabled={busy} onClick={() => void manage()}>{busy ? "Opening…" : "Manage plan in Shopify"}</button>
              </div>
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
                  disabled={busy}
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
                {canSeePrices ? d.plans.map((plan) => (
                  <div key={plan.code}>
                    <h3>{plan.name}</h3>
                    <strong>
                      {formatMoney(plan.monthlyUsd, "USD")} / month
                    </strong>
                    <ul>{PLAN_FEATURES[plan.code].map((feature) => <li key={feature}>{feature}</li>)}</ul>
                  </div>
                )) : <p className="report-note" role="status">Plans and prices: Not available for your role.</p>}
              </div>
            </div>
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
      <ReportEmailsCard />
      <NotificationsCard />
      <DemoDataCard />
    </WorkspacePage>
  );
}

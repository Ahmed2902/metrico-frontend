"use client";

import { useState } from "react";
import { ReportPanel } from "@/shared/components/merchant/Workspace";
import { useSession } from "@/modules/session/SessionProvider";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { useDemoShown } from "@/shared/design-system/demo-shown";
import { can, lockedReason } from "@/modules/team/roles";
import { api } from "@/shared/lib/api";
import type { UrgentAlerts } from "../urgent-alerts.api";
import { UrgentAlertsSettings } from "./UrgentAlertsSettings";
import "@/modules/tracking/components/event-sharing.css";

/* Business alerts: one switch for the email about stock, ad spend with no orders, a sharp drop in orders, and return on ad spend far under the target. The state is read from the store's
   flags; only owners and admins can change it, and the server decides (a refusal is shown as such). */
export function NotificationsCard() {
  const { store } = useSession();
  // The flags are the real store's. The demo store says itself whether its alerts are on.
  const demo = useDemoShown();
  const [refresh, setRefresh] = useState(0);
  const flags = useStoreResource<{ flags: Record<string, boolean> }>("/feature-flags", refresh);
  const [demoAlerts, setDemoAlerts] = useState<UrgentAlerts | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  if (!store) return null;
  const on = demo ? demoAlerts?.enabled === true : flags.data?.flags?.["business-alerts"] === true;
  const known = !demo && !!flags.data && !flags.error;
  const canChange = !demo && can(store.role, "editSettings");
  async function change(next: boolean) {
    setBusy(true); setError(null); setSaved(null);
    try {
      await api(`/v1/stores/${store!.id}/feature-flags/business-alerts`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) }, { invalidateResourceCache: true });
      setSaved(next ? "Business alerts are on." : "Business alerts are off.");
      setRefresh((n) => n + 1);
    } catch (e) {
      const status = (e as { status?: number }).status;
      setError(status === 403 ? "Only owners and admins can change this." : e instanceof Error ? e.message : "Could not save this.");
    } finally { setBusy(false); }
  }
  return (
    <ReportPanel title="Notifications">
      <div className="mx-stack" data-testid="notifications-card" style={{ padding: "4px 18px 18px" }}>
        <div className="mx-row" style={{ alignItems: "center", gap: "var(--mx-space-3)" }}>
          <button type="button" role="switch" aria-checked={on} aria-label="Business alerts" className="mx-switch" disabled={!canChange || busy || !known} onClick={() => void change(!on)}><span aria-hidden="true" /></button>
          <strong>Business alerts</strong>
        </div>
        <p className="mx-note" style={{ margin: 0 }}>Get an email when a product is out of stock or low, ads spend with no orders, orders drop sharply, or return on ad spend is far under your target. At most once a week each.</p>
        {flags.error && !demo ? <p role="alert" className="mx-note" style={{ margin: 0 }} data-testid="alerts-load-error">Could not read this setting. <button type="button" className="mx-link-button" onClick={() => setRefresh((n) => n + 1)}>Try again</button></p> : null}
        {!canChange ? <p className="mx-note" style={{ margin: 0 }} data-testid="alerts-owner-only">{lockedReason()}</p> : null}
        {saved ? <p role="status" className="mx-note" style={{ margin: 0 }} data-testid="alerts-saved">{saved}</p> : null}
        {error ? <p role="alert" className="mx-note" style={{ margin: 0, color: "var(--mx-danger)" }} data-testid="alerts-error">{error}</p> : null}
        <UrgentAlertsSettings key={`${store.id}:${demo}`} storeId={store.id} on={demo || on} canChange={canChange} onRead={setDemoAlerts} />
      </div>
    </ReportPanel>
  );
}

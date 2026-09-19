"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { relativeTime } from "@/shared/lib/format";
import { getIntelligenceSettings, updateInventoryIntelligenceSettings } from "../intelligence.api";
import type { InventoryIntelligenceMode } from "../intelligence.types";

const modes: Array<{ value: InventoryIntelligenceMode; title: string; description: string; tone: "neutral" | "good" | "warn" }> = [
  { value: "DISABLED", title: "Disabled", description: "Keep Shopify inventory diagnostic only. Stock quantities never affect decision recommendations.", tone: "neutral" },
  { value: "TRUSTED", title: "Trusted", description: "Use Shopify inventory as evidence for deterministic stock runway and paid-demand conflict checks.", tone: "good" },
  { value: "UNRELIABLE", title: "Unreliable / needs review", description: "Keep stock visible, but prevent inventory-aware recommendations because the quantities are not dependable.", tone: "warn" },
];

export function InventoryIntelligenceSettingsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const settings = useApiResource(storeId ? `intelligence-settings:${storeId}` : null, () => getIntelligenceSettings(storeId!));
  const [saving, setSaving] = useState(false);
  const [restockLeadTimeDays, setRestockLeadTimeDays] = useState("14");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!settings.data) return;
    setRestockLeadTimeDays(String(settings.data.inventoryRestockLeadDays));
    setLowStockThreshold(String(settings.data.inventoryLowStockThreshold));
  }, [settings.data]);

  if (!store) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  async function update(input: { mode?: InventoryIntelligenceMode; restockLeadTimeDays?: number; lowStockThreshold?: number }, success: string) {
    if (!storeId || !canManage || saving) return;
    setSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      await updateInventoryIntelligenceSettings(storeId, input);
      await settings.reload();
      setNotice(success);
    } catch (error) {
      setMutationError(errorMessage(error, "Inventory settings could not be updated"));
    } finally {
      setSaving(false);
    }
  }

  async function savePlanning() {
    const leadDays = Number(restockLeadTimeDays);
    const threshold = Number(lowStockThreshold);
    if (!Number.isInteger(leadDays) || leadDays < 1 || leadDays > 365) {
      setMutationError("Restock lead time must be a whole number between 1 and 365 days.");
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 1_000_000) {
      setMutationError("Low-stock threshold must be a whole number of units, zero or greater.");
      return;
    }
    await update({ restockLeadTimeDays: leadDays, lowStockThreshold: threshold }, "Inventory planning thresholds saved.");
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Settings · inventory intelligence"
        title="Inventory Intelligence"
        description="Tell Stride whether Shopify stock is reliable, how long replenishment normally takes, and what quantity you consider low stock."
        actions={settings.data ? <StatusBadge status={settings.data.inventoryIntelligenceMode} tone={settings.data.inventoryIntelligenceMode === "TRUSTED" ? "good" : settings.data.inventoryIntelligenceMode === "UNRELIABLE" ? "warn" : "neutral"} /> : undefined}
      />

      {settings.loading && !settings.data ? <StatePanel title="Reading inventory settings…" /> : null}
      {settings.error ? <StatePanel tone="error" title="Inventory Intelligence settings could not be loaded." description={settings.error} action={<button className="secondary-button" onClick={() => void settings.reload()}>Retry</button>} /> : null}
      {mutationError ? <StatePanel tone="error" title="Setting was not changed." description={mutationError} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Inventory Intelligence</span><strong>{notice}</strong></div></div> : null}

      {settings.data ? <>
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Planning thresholds</span><h2>How early should Stride flag replenishment risk?</h2></div><span className="text-sm opacity-70">Reviewed {relativeTime(settings.data.inventoryReviewedAt)}</span></div>
          <div className="grid gap-5 p-5 lg:grid-cols-2">
            <label className="inventory-setting-field"><span>Restock lead time</span><strong>Factory / supplier time in days</strong><input type="number" min={1} max={365} step={1} value={restockLeadTimeDays} disabled={!canManage || saving} onChange={(event) => setRestockLeadTimeDays(event.target.value)} /><small>If observed days of stock cover falls to this lead time or below, replenishment is already time-sensitive.</small></label>
            <label className="inventory-setting-field"><span>Low-stock threshold</span><strong>Absolute sellable units</strong><input type="number" min={0} max={1000000} step={1} value={lowStockThreshold} disabled={!canManage || saving} onChange={(event) => setLowStockThreshold(event.target.value)} /><small>A product at or below this quantity is flagged as low stock even when recent sales velocity is unavailable.</small></label>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-[var(--ws-border)] px-5 py-4"><p className="text-sm opacity-70"><strong>Reorder risk</strong> = trusted inventory AND (days cover ≤ restock lead time OR available units ≤ low-stock threshold).</p><button className="primary-button" type="button" disabled={!canManage || saving} onClick={() => void savePlanning()}>{saving ? "Saving…" : "Save planning settings"}</button></div>
        </section>

        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Merchant trust decision</span><h2>Does Shopify represent what you can actually sell?</h2></div></div>
          <div className="grid gap-3 p-4 lg:grid-cols-3">{modes.map((mode) => { const active = settings.data!.inventoryIntelligenceMode === mode.value; return <article className={`surface-card p-5 ${active ? "ring-2 ring-emerald-700/30" : ""}`} key={mode.value}><div className="flex items-center justify-between gap-3"><strong>{mode.title}</strong><StatusBadge status={active ? "SELECTED" : mode.value} tone={active ? mode.tone : "neutral"} /></div><p className="mt-3 text-sm opacity-75">{mode.description}</p><button className={active ? "secondary-button mt-5" : "primary-button mt-5"} type="button" disabled={!canManage || active || saving} onClick={() => void update({ mode: mode.value }, `Inventory Intelligence is now ${mode.value.toLowerCase()}.`)}>{active ? "Current setting" : `Use ${mode.title}`}</button></article>; })}</div>
        </section>

        {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change inventory settings." description="These settings control whether and when stock evidence can influence merchant-facing risk signals." /> : null}
        <section className="v1-recommendation-principles"><div><span>Days cover</span><strong>Available ÷ observed units/day</strong><small>Historical velocity, not a forecast.</small></div><div><span>Lead time</span><strong>{settings.data.inventoryRestockLeadDays} days</strong><small>Merchant-entered replenishment time.</small></div><div><span>Low stock</span><strong>≤ {settings.data.inventoryLowStockThreshold} units</strong><small>Absolute quantity guardrail.</small></div><div><span>Prediction</span><strong>None</strong><small>Stride does not label runway as forecast demand.</small></div></section>
      </> : null}
    </div>
  );
}

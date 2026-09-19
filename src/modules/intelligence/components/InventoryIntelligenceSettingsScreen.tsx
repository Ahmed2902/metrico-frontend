"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { relativeTime } from "@/shared/lib/format";
import {
  getIntelligenceSettings,
  getInventoryPlanningSettings,
  updateInventoryIntelligenceMode,
  updateInventoryPlanningSettings,
} from "../intelligence.api";
import type { InventoryIntelligenceMode } from "../intelligence.types";

const modes: Array<{
  value: InventoryIntelligenceMode;
  title: string;
  description: string;
  tone: "neutral" | "good" | "warn";
}> = [
  {
    value: "DISABLED",
    title: "Disabled",
    description: "Keep Shopify inventory diagnostic only. Stock quantities never affect decision recommendations.",
    tone: "neutral",
  },
  {
    value: "TRUSTED",
    title: "Trusted",
    description: "Use Shopify inventory, recent selling velocity, your replenishment lead time, and your low-stock threshold in deterministic supply decisions.",
    tone: "good",
  },
  {
    value: "UNRELIABLE",
    title: "Unreliable / needs review",
    description: "Keep stock visible, but prevent inventory-aware recommendations because the quantities are not dependable.",
    tone: "warn",
  },
];

export function InventoryIntelligenceSettingsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const settings = useApiResource(
    storeId ? `intelligence-settings:${storeId}` : null,
    () => getIntelligenceSettings(storeId!),
  );
  const planning = useApiResource(
    storeId ? `inventory-planning-settings:${storeId}` : null,
    () => getInventoryPlanningSettings(storeId!),
  );
  const [saving, setSaving] = useState<InventoryIntelligenceMode | null>(null);
  const [planningSaving, setPlanningSaving] = useState(false);
  const [leadTimeDays, setLeadTimeDays] = useState("14");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!planning.data) return;
    setLeadTimeDays(String(planning.data.restockLeadTimeDays));
    setLowStockThreshold(String(planning.data.lowStockThreshold));
  }, [planning.data]);

  if (!store) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  async function setMode(mode: InventoryIntelligenceMode) {
    if (!storeId || !canManage) return;
    setSaving(mode);
    setMutationError(null);
    setNotice(null);
    try {
      await updateInventoryIntelligenceMode(storeId, mode);
      await settings.reload();
      setNotice(`Inventory Intelligence is now ${mode.toLowerCase()}.`);
    } catch (error) {
      setMutationError(errorMessage(error, "Inventory Intelligence could not be updated"));
    } finally {
      setSaving(null);
    }
  }

  async function savePlanning() {
    if (!storeId || !canManage || planningSaving) return;
    const restockLeadTimeDays = Number(leadTimeDays);
    const lowStock = Number(lowStockThreshold);
    if (!Number.isInteger(restockLeadTimeDays) || restockLeadTimeDays < 0 || restockLeadTimeDays > 3650) {
      setMutationError("Restock lead time must be a whole number between 0 and 3650 days.");
      return;
    }
    if (!Number.isInteger(lowStock) || lowStock < 0 || lowStock > 1_000_000_000) {
      setMutationError("Low-stock threshold must be a non-negative whole number.");
      return;
    }

    setPlanningSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      await updateInventoryPlanningSettings(storeId, {
        restockLeadTimeDays,
        lowStockThreshold: lowStock,
      });
      await Promise.all([planning.reload(), settings.reload()]);
      setNotice("Inventory planning thresholds were saved and will be used by future supply decisions.");
    } catch (error) {
      setMutationError(errorMessage(error, "Inventory planning thresholds could not be saved"));
    } finally {
      setPlanningSaving(false);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Settings · inventory intelligence"
        title="Inventory Intelligence"
        description="Tell Stride whether Shopify stock is reliable, how long replenishment normally takes, and when you consider stock low. Stride compares those settings with recent observed velocity; it does not forecast demand."
        actions={settings.data ? <StatusBadge status={settings.data.inventoryIntelligenceMode} tone={settings.data.inventoryIntelligenceMode === "TRUSTED" ? "good" : settings.data.inventoryIntelligenceMode === "UNRELIABLE" ? "warn" : "neutral"} /> : undefined}
      />

      {settings.loading || planning.loading ? <StatePanel title="Reading inventory settings…" /> : null}
      {settings.error || planning.error ? <StatePanel tone="error" title="Inventory Intelligence settings could not be loaded." description={settings.error ?? planning.error ?? undefined} action={<button className="secondary-button" onClick={() => void Promise.all([settings.reload(), planning.reload()])}>Retry</button>} /> : null}
      {mutationError ? <StatePanel tone="error" title="Setting was not changed." description={mutationError} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Inventory Intelligence</span><strong>{notice}</strong></div></div> : null}

      {settings.data ? (
        <>
          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Merchant trust decision</span><h2>Does Shopify represent what you can actually sell?</h2></div>
              <span className="text-sm opacity-70">Reviewed {relativeTime(settings.data.inventoryReviewedAt)}</span>
            </div>
            <div className="grid gap-3 p-4 lg:grid-cols-3">
              {modes.map((mode) => {
                const active = settings.data?.inventoryIntelligenceMode === mode.value;
                return (
                  <article className={`surface-card p-5 ${active ? "ring-2 ring-emerald-700/30" : ""}`} key={mode.value}>
                    <div className="flex items-center justify-between gap-3"><strong>{mode.title}</strong><StatusBadge status={active ? "SELECTED" : mode.value} tone={active ? mode.tone : "neutral"} /></div>
                    <p className="mt-3 text-sm opacity-75">{mode.description}</p>
                    <button className={active ? "secondary-button mt-5" : "primary-button mt-5"} type="button" disabled={!canManage || active || saving !== null} onClick={() => void setMode(mode.value)}>
                      {saving === mode.value ? "Saving…" : active ? "Current setting" : `Use ${mode.title}`}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          {planning.data ? (
            <section className="v1-data-surface">
              <div className="v1-data-toolbar">
                <div><span>Supply planning</span><h2>When should Stride consider inventory at risk?</h2></div>
                <span className="text-sm opacity-70">Saved {relativeTime(planning.data.reviewedAt)}</span>
              </div>
              <div className="grid gap-4 p-4 md:grid-cols-2">
                <label className="surface-card p-5">
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Restock lead time</span>
                  <strong className="mt-1 block">Days from reorder to sellable stock</strong>
                  <p className="mt-2 text-sm opacity-70">Use your factory or supplier turnaround time. If observed days of cover fall inside this lead time, Stride treats replenishment as urgent.</p>
                  <div className="mt-4 flex items-center gap-2"><input className="w-28 rounded-lg border border-[var(--ws-border)] bg-transparent px-3 py-2" aria-label="Restock lead time days" type="number" min="0" max="3650" step="1" value={leadTimeDays} onChange={(event) => setLeadTimeDays(event.target.value)} disabled={!canManage || planningSaving} /><span className="text-sm opacity-70">days</span></div>
                </label>
                <label className="surface-card p-5">
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Low-stock threshold</span>
                  <strong className="mt-1 block">Quantity you consider low stock</strong>
                  <p className="mt-2 text-sm opacity-70">When available stock is at or below this quantity, Stride can raise a supply-risk decision even before runway becomes critically short.</p>
                  <div className="mt-4 flex items-center gap-2"><input className="w-32 rounded-lg border border-[var(--ws-border)] bg-transparent px-3 py-2" aria-label="Low stock threshold units" type="number" min="0" step="1" value={lowStockThreshold} onChange={(event) => setLowStockThreshold(event.target.value)} disabled={!canManage || planningSaving} /><span className="text-sm opacity-70">units</span></div>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] px-4 py-3">
                <span className="text-sm opacity-70">These thresholds only influence recommendations when Inventory Intelligence is Trusted.</span>
                <button className="primary-button" type="button" disabled={!canManage || planningSaving} onClick={() => void savePlanning()}>{planningSaving ? "Saving thresholds…" : "Save inventory thresholds"}</button>
              </div>
            </section>
          ) : null}

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change inventory settings." description="You can inspect the current values, but these settings control which recommendations are allowed to use stock evidence." /> : null}

          <section className="v1-recommendation-principles">
            <div><span>Disabled</span><strong>Diagnostic stock only</strong><small>No stock-driven recommendation.</small></div>
            <div><span>Trusted</span><strong>Current velocity allowed</strong><small>daysCover = available ÷ recent observed units/day</small></div>
            <div><span>Lead time</span><strong>Merchant-defined</strong><small>Runway is compared with actual replenishment time.</small></div>
            <div><span>Prediction</span><strong>None</strong><small>Stride does not label current-velocity runway as a forecast.</small></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

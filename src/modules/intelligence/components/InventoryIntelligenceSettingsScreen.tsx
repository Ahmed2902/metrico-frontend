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
  updateInventoryIntelligenceMode,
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
    description: "Use Shopify inventory with observed sales velocity, your replenishment lead time, and low-stock threshold.",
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
  const [mode, setMode] = useState<InventoryIntelligenceMode>("DISABLED");
  const [restockLeadDays, setRestockLeadDays] = useState(14);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!settings.data) return;
    setMode(settings.data.inventoryIntelligenceMode);
    setRestockLeadDays(settings.data.restockLeadDays);
    setLowStockThreshold(settings.data.lowStockThreshold);
  }, [settings.data]);

  if (!store) return null;
  const canManage = store.role === "OWNER" || store.role === "ADMIN";

  async function save(nextMode = mode) {
    if (!storeId || !canManage || saving) return;
    setSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      const result = await updateInventoryIntelligenceMode(storeId, {
        mode: nextMode,
        restockLeadDays,
        lowStockThreshold,
      });
      setMode(result.inventoryIntelligenceMode);
      setRestockLeadDays(result.restockLeadDays);
      setLowStockThreshold(result.lowStockThreshold);
      await settings.reload();
      setNotice("Inventory policy saved. New inventory reads and recommendations will use these merchant thresholds.");
    } catch (error) {
      setMutationError(errorMessage(error, "Inventory policy could not be updated"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Settings · inventory intelligence"
        title="Inventory Intelligence"
        description="Tell Stride when stock should be considered low and how long replenishment normally takes. Days of cover stays observed-velocity evidence, not a forecast."
        actions={settings.data ? <StatusBadge status={settings.data.inventoryIntelligenceMode} tone={settings.data.inventoryIntelligenceMode === "TRUSTED" ? "good" : settings.data.inventoryIntelligenceMode === "UNRELIABLE" ? "warn" : "neutral"} /> : undefined}
      />

      {settings.loading ? <StatePanel title="Reading inventory policy…" /> : null}
      {settings.error ? <StatePanel tone="error" title="Inventory Intelligence settings could not be loaded." description={settings.error} action={<button className="secondary-button" onClick={() => void settings.reload()}>Retry</button>} /> : null}
      {mutationError ? <StatePanel tone="error" title="Setting was not changed." description={mutationError} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Inventory Intelligence</span><strong>{notice}</strong></div></div> : null}

      {settings.data ? (
        <>
          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Merchant inventory policy</span><h2>When should Stride treat supply as risky?</h2></div>
              <span className="text-sm opacity-70">Reviewed {relativeTime(settings.data.inventoryReviewedAt)}</span>
            </div>

            <div className="grid gap-4 p-5 md:grid-cols-2">
              <label className="surface-card p-5">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Restock lead time</span>
                <strong className="mt-2 block text-lg">Factory / supplier time</strong>
                <p className="mt-2 text-sm opacity-70">How many days usually pass between deciding to reorder and stock becoming available to sell?</p>
                <div className="mt-4 flex items-center gap-3"><input className="w-28 rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2 text-lg font-semibold" type="number" min={0} max={365} value={restockLeadDays} onChange={(event) => setRestockLeadDays(Math.max(0, Math.min(365, Number(event.target.value) || 0)))} /><span>days</span></div>
              </label>
              <label className="surface-card p-5">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Low-stock threshold</span>
                <strong className="mt-2 block text-lg">Absolute units warning</strong>
                <p className="mt-2 text-sm opacity-70">Flag tracked inventory at or below this number even when recent selling velocity is too sparse to calculate days of cover.</p>
                <div className="mt-4 flex items-center gap-3"><input className="w-32 rounded-xl border border-[var(--ws-border)] bg-transparent px-3 py-2 text-lg font-semibold" type="number" min={0} max={1000000} value={lowStockThreshold} onChange={(event) => setLowStockThreshold(Math.max(0, Math.min(1_000_000, Number(event.target.value) || 0)))} /><span>units</span></div>
              </label>
            </div>
          </section>

          <section className="v1-data-surface mt-5">
            <div className="v1-data-toolbar"><div><span>Inventory trust</span><h2>Can Shopify stock influence decisions?</h2></div></div>
            <div className="grid gap-3 p-4 lg:grid-cols-3">
              {modes.map((item) => {
                const active = mode === item.value;
                return (
                  <article className={`surface-card p-5 ${active ? "ring-2 ring-emerald-700/30" : ""}`} key={item.value}>
                    <div className="flex items-center justify-between gap-3"><strong>{item.title}</strong><StatusBadge status={active ? "SELECTED" : item.value} tone={active ? item.tone : "neutral"} /></div>
                    <p className="mt-3 text-sm opacity-75">{item.description}</p>
                    <button className={active ? "secondary-button mt-5" : "primary-button mt-5"} type="button" disabled={!canManage || saving} onClick={() => { setMode(item.value); void save(item.value); }}>
                      {saving ? "Saving…" : active ? "Current setting" : `Use ${item.title}`}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <div className="mt-5 flex justify-end"><button className="primary-button" type="button" disabled={!canManage || saving} onClick={() => void save()}>{saving ? "Saving inventory policy…" : "Save inventory policy"}</button></div>

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change inventory policy." description="You can inspect the current values, but these settings affect supply-risk decisions." /> : null}

          <section className="v1-recommendation-principles">
            <div><span>Low stock</span><strong>≤ {lowStockThreshold} units</strong><small>Absolute merchant threshold.</small></div>
            <div><span>Reorder pressure</span><strong>≤ {restockLeadDays} days cover</strong><small>Current stock may run out before normal replenishment arrives.</small></div>
            <div><span>Days cover</span><strong>Available ÷ observed units/day</strong><small>Historical velocity, not forecast demand.</small></div>
            <div><span>Prediction</span><strong>None</strong><small>No ML demand forecast in V1.</small></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

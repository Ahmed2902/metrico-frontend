"use client";

import { useState } from "react";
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
import type { InventoryIntelligenceMode, InventoryPlanningSettings } from "../intelligence.types";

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
    description: "Use Shopify inventory as evidence for deterministic days-cover and paid-demand conflict checks.",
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
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Settings · inventory intelligence"
        title="Inventory Intelligence"
        description="Tell Metrico whether Shopify stock is reliable, how long replenishment normally takes, and what your business considers low stock."
        actions={settings.data ? <StatusBadge status={settings.data.inventoryIntelligenceMode} tone={settings.data.inventoryIntelligenceMode === "TRUSTED" ? "good" : settings.data.inventoryIntelligenceMode === "UNRELIABLE" ? "warn" : "neutral"} /> : undefined}
      />

      {settings.loading ? <StatePanel title="Reading inventory trust settings…" /> : null}
      {settings.error ? <StatePanel tone="error" title="Inventory Intelligence settings could not be loaded." description={settings.error} action={<button className="secondary-button" onClick={() => void settings.reload()}>Retry</button>} /> : null}
      {planning.error ? <StatePanel tone="error" title="Inventory planning settings could not be loaded." description={planning.error} action={<button className="secondary-button" onClick={() => void planning.reload()}>Retry</button>} /> : null}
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

          {planning.loading && !planning.data ? <StatePanel title="Reading replenishment assumptions…" /> : null}
          {planning.data ? (
            <InventoryPlanningForm
              key={`${planning.data.inventoryRestockLeadTimeDays}:${planning.data.inventoryLowStockThreshold}`}
              data={planning.data}
              canManage={canManage}
              onError={setMutationError}
              onSaved={async () => {
                await planning.reload();
                setNotice("Inventory planning assumptions were saved.");
              }}
              storeId={storeId!}
            />
          ) : null}

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change inventory settings." description="You can inspect the current settings, but inventory trust and replenishment assumptions affect store-wide planning signals." /> : null}

          <section className="v1-recommendation-principles">
            <div><span>Low stock</span><strong>Merchant threshold</strong><small>Flags current available units at or below your threshold.</small></div>
            <div><span>Lead-time demand</span><strong>Observed units/day × restock days</strong><small>How much stock current velocity would consume while replenishment is in progress.</small></div>
            <div><span>Reorder point</span><strong>Lead-time demand + low-stock buffer</strong><small>Used to show when replenishment should start under current observed velocity.</small></div>
            <div><span>Prediction</span><strong>None</strong><small>These are deterministic current-velocity planning signals, not a demand forecast.</small></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function InventoryPlanningForm({
  data,
  storeId,
  canManage,
  onSaved,
  onError,
}: {
  data: InventoryPlanningSettings;
  storeId: string;
  canManage: boolean;
  onSaved: () => Promise<void>;
  onError: (message: string | null) => void;
}) {
  const [leadTimeDays, setLeadTimeDays] = useState(String(data.inventoryRestockLeadTimeDays));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(data.inventoryLowStockThreshold));
  const [saving, setSaving] = useState(false);

  async function save() {
    const restockLeadTimeDays = Number(leadTimeDays);
    const threshold = Number(lowStockThreshold);
    if (!Number.isInteger(restockLeadTimeDays) || restockLeadTimeDays < 0 || restockLeadTimeDays > 365) {
      onError("Restock lead time must be a whole number from 0 to 365 days.");
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 1_000_000) {
      onError("Low-stock threshold must be a non-negative whole number.");
      return;
    }

    setSaving(true);
    onError(null);
    try {
      await updateInventoryPlanningSettings(storeId, {
        restockLeadTimeDays,
        lowStockThreshold: threshold,
      });
      await onSaved();
    } catch (error) {
      onError(errorMessage(error, "Inventory planning settings could not be updated"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="v1-data-surface mt-4">
      <div className="v1-data-toolbar">
        <div><span>Replenishment planning</span><h2>When should Metrico tell you stock is getting tight?</h2></div>
      </div>
      <div className="grid gap-4 p-4 md:grid-cols-2">
        <label className="surface-card p-5">
          <span className="text-sm font-semibold">Factory / supplier restock time</span>
          <p className="mt-1 text-sm opacity-70">Typical calendar days from placing a replenishment order until stock is available to sell.</p>
          <div className="mt-4 flex items-center gap-2"><input className="input-field max-w-40" type="number" min="0" max="365" step="1" value={leadTimeDays} disabled={!canManage || saving} onChange={(event) => setLeadTimeDays(event.target.value)} /><span className="text-sm opacity-70">days</span></div>
        </label>
        <label className="surface-card p-5">
          <span className="text-sm font-semibold">Low-stock threshold</span>
          <p className="mt-1 text-sm opacity-70">The minimum unit buffer you want to keep after expected lead-time demand.</p>
          <div className="mt-4 flex items-center gap-2"><input className="input-field max-w-40" type="number" min="0" max="1000000" step="1" value={lowStockThreshold} disabled={!canManage || saving} onChange={(event) => setLowStockThreshold(event.target.value)} /><span className="text-sm opacity-70">units</span></div>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ws-border)] px-4 py-4">
        <p className="text-sm opacity-70">Reorder point = observed units/day × restock days + low-stock threshold.</p>
        <button className="primary-button" type="button" disabled={!canManage || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save planning settings"}</button>
      </div>
    </section>
  );
}

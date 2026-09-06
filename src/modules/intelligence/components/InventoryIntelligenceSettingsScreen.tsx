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
        description="Tell Stride whether Shopify stock is reliable enough to influence decisions. Current-velocity days cover is deterministic evidence, not a forecast."
        actions={settings.data ? <StatusBadge status={settings.data.inventoryIntelligenceMode} tone={settings.data.inventoryIntelligenceMode === "TRUSTED" ? "good" : settings.data.inventoryIntelligenceMode === "UNRELIABLE" ? "warn" : "neutral"} /> : undefined}
      />

      {settings.loading ? <StatePanel title="Reading inventory trust settings…" /> : null}
      {settings.error ? <StatePanel tone="error" title="Inventory Intelligence settings could not be loaded." description={settings.error} action={<button className="secondary-button" onClick={() => void settings.reload()}>Retry</button>} /> : null}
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

          {!canManage ? <StatePanel eyebrow="READ ONLY" title="Only store Owners/Admins can change inventory trust." description="You can inspect the current setting, but this decision controls which recommendations are allowed to use stock evidence." /> : null}

          <section className="v1-recommendation-principles">
            <div><span>Disabled</span><strong>Diagnostic stock only</strong><small>No stock-driven recommendation.</small></div>
            <div><span>Trusted</span><strong>Current velocity allowed</strong><small>daysCover = available ÷ recent observed units/day</small></div>
            <div><span>Unreliable</span><strong>Visible but excluded</strong><small>Prevents misleading stock/spend conflicts.</small></div>
            <div><span>Prediction</span><strong>None</strong><small>Stride does not label current-velocity runway as a forecast.</small></div>
          </section>
        </>
      ) : null}
    </div>
  );
}

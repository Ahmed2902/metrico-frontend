"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card, ChannelChip } from "@/shared/design-system";
import { storeApi } from "@/shared/lib/store-api";
import { getConversionDestinations, providerNames, type AdProvider, type Destination } from "@/modules/conversions/conversions.api";
import "./event-sharing.css";

/* Who sends your purchase events. A merchant who already has another app sending events to an ad platform can switch Metrico's sending off for that platform and keep
   Metrico's reporting. The switch changes only the delivery mode of the destination that is already set up (live or paused). It never sets one up. */

const CHANNEL = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
export type SharingRow = { provider: AdProvider; name: string; on: boolean };

/** The switches. Turning one off says what happens; turning one on reminds you to switch the other app off first. */
export function EventSharingView({ rows, canEdit, busy, error, onToggle }: { rows: SharingRow[]; canEdit: boolean; busy: AdProvider | null; error: string | null; onToggle: (provider: AdProvider, next: boolean) => void }) {
  return (
    <Card title="Who sends your purchase events">
      <div className="mx-stack" data-testid="event-sharing">
        <p className="mx-note" style={{ margin: 0 }}>Already have another app sending purchase events to an ad platform? Turn Metrico&apos;s sending off for that platform so an order is not counted twice. Metrico keeps reporting either way.</p>
        {rows.length === 0 ? <p className="mx-note" style={{ margin: 0 }}>No ad platform has a pixel set up for Metrico yet, so Metrico is not sending anything. <Link className="mx-card-link" href="/app/integrations">Open Connections</Link></p> : (
          <ul className="mx-sharing-list">
            {rows.map((r) => (
              <li key={r.provider} data-provider={r.provider}>
                <span className="mx-sharing-name"><ChannelChip channel={CHANNEL[r.provider]}>{r.name}</ChannelChip></span>
                <span className="mx-sharing-state">{r.on ? "Metrico sends purchase events" : "Paused: Metrico sends nothing"}</span>
                <button type="button" role="switch" aria-checked={r.on} aria-label={`Metrico sends purchase events to ${r.name}`} className="mx-switch" disabled={!canEdit || busy !== null} onClick={() => onToggle(r.provider, !r.on)}>
                  <span aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {rows.some((r) => !r.on) ? <p className="mx-note" style={{ margin: 0 }} data-testid="sharing-paused-note">While a platform is paused, make sure your other app is sending its purchases. Turning it back on starts Metrico sending again.</p> : null}
        {!canEdit ? <p className="mx-note" style={{ margin: 0 }}>Only owners and admins can change this.</p> : null}
        {error ? <p role="alert" className="mx-note" data-testid="sharing-error" style={{ margin: 0 }}>{error}</p> : null}
      </div>
    </Card>
  );
}

const PROVIDERS: AdProvider[] = ["META", "TIKTOK", "GOOGLE_ADS"];
const isOn = (d: Destination) => (d.configJson?.deliveryMode ?? "LIVE") === "LIVE";

/** Real data: the destinations the store has, switched between live and paused. */
export function LiveEventSharing({ storeId, canEdit }: { storeId: string; canEdit: boolean }) {
  const [items, setItems] = useState<Destination[] | null>(null);
  const [busy, setBusy] = useState<AdProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => getConversionDestinations(storeId, PROVIDERS).then((d) => setItems(d.items.filter((i) => i.status === "ACTIVE")), () => setItems([])), [storeId]);
  useEffect(() => { void load(); }, [load]);
  if (items === null) return null;
  const rows: SharingRow[] = PROVIDERS.flatMap((p) => { const d = items.find((i) => i.provider === p); return d ? [{ provider: p, name: providerNames[p], on: isOn(d) }] : []; });
  async function toggle(provider: AdProvider, next: boolean) {
    const d = items?.find((i) => i.provider === provider);
    if (!d || !canEdit) return;
    setBusy(provider); setError(null);
    try {
      await storeApi(storeId, `/conversion-delivery/destinations/${encodeURIComponent(d.id)}/signals`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ enhancedMatching: d.configJson?.enhancedMatching === true, funnelEvents: d.configJson?.funnelEvents ?? provider !== "GOOGLE_ADS", overlapPolicy: "STRIDE_EXCLUSIVE", deliveryMode: next ? "LIVE" : "PAUSED" }),
      });
      await load();
    } catch { setError(`Sending to ${providerNames[provider]} was not changed. Try again.`); } finally { setBusy(null); }
  }
  return <EventSharingView rows={rows} canEdit={canEdit} busy={busy} error={error} onToggle={(p, n) => void toggle(p, n)} />;
}

/** Sample data: the switches work on this page only and change nothing. */
export function DemoEventSharing() {
  const [off, setOff] = useState<Set<AdProvider>>(new Set());
  const rows: SharingRow[] = PROVIDERS.map((p) => ({ provider: p, name: providerNames[p], on: !off.has(p) }));
  return <EventSharingView rows={rows} canEdit busy={null} error={null} onToggle={(p, n) => setOff((s) => { const x = new Set(s); if (n) x.delete(p); else x.add(p); return x; })} />;
}

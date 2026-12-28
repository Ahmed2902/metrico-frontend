"use client";

import { useEffect, useState } from "react";
import { Badge, Card, ChannelChip, DataTable, EmptyState, StatusDot } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { getDeliveryHealth, type DeliveryHealth } from "@/modules/tracking/delivery-health.api";
import { rateText } from "@/modules/tracking/delivery-health.model";
import type { AdsChannel } from "../ads-read.api";
import { FRESHNESS_LABEL } from "../ads-read.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const unknown = (why: string) => <span className="mx-unknown" data-value-state="unknown" title={why}>Unknown</span>;

/** One line per platform: whether the purchases reach it and how fresh its numbers are. What a platform cannot report, and its notes, are under More. */
export function AdsDataQuality({ storeId, channels, timeZone }: { storeId: string; channels: AdsChannel[]; timeZone: string }) {
  const { filters } = useSharedFilters();
  const [events, setEvents] = useState<DeliveryHealth | "failed" | null>(null);
  useEffect(() => {
    let off = false;
    setEvents(null);
    getDeliveryHealth(storeId, { from: filters.from, to: filters.to, compare: false }).then((d) => { if (!off) setEvents(d); }, () => { if (!off) setEvents("failed"); });
    return () => { off = true; };
  }, [storeId, filters.from, filters.to]);
  const delivered = (c: AdsChannel) => {
    if (events === null) return <span className="mx-note">Loading…</span>;
    const p = events === "failed" ? undefined : events.providers.find((x) => x.provider === c.provider);
    if (!p) return unknown("This could not be read.");
    if (p.state === "NO_DESTINATION") return <span className="mx-note">Not set up</span>;
    return p.purchases.acceptanceRate === null ? unknown("No purchase was sent and answered in these dates.") : rateText(p.purchases.acceptanceRate);
  };
  return (
    <Card title="Data quality by platform" padded={false}>
      <DataTable
        caption="Data quality by platform" rows={channels} rowKey={(c) => c.provider} empty={<EmptyState title="No connected platform" />}
        columns={[
          { key: "p", header: "Platform", render: (c) => <ChannelChip channel={CHANNEL_KEY[c.provider]}>{c.displayLabel}</ChannelChip> },
          { key: "ev", header: "Purchase events delivered", align: "end", render: (c) => <span data-testid={`events-${c.provider}`}>{delivered(c)}</span> },
          { key: "f", header: "Data freshness", render: (c) => { const f = c.dataQuality.freshness; const tone = f.state === "FRESH" ? "success" : f.state === "STALE" ? "warning" : "neutral"; return <span className="mx-inline-status" data-testid={`freshness-${c.provider}`}><StatusDot tone={tone} /><Badge tone={tone}>{FRESHNESS_LABEL[f.state]}</Badge>{c.connected ? null : <span className="mx-note"> no longer connected</span>}{f.latestSyncedAt ? <span className="mx-note"> last sync {formatStoreDate(f.latestSyncedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span> : null}</span>; } },
        ]}
      />
    </Card>
  );
}

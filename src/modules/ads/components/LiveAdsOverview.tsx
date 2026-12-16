"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, Donut, EmptyState, KpiTile, type Column } from "@/shared/design-system";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { formatStoreDate } from "@/shared/lib/store-time";
import { CompetitorsCard } from "./CompetitorsCard";
import { RoasDriversCard } from "./RoasDriversCard";
import { PlatformVsStoreCard } from "./PlatformVsStoreCard";
import { getAdsOverview, type AdsChannel, type AdsOverview } from "../ads-read.api";
import { FRESHNESS_LABEL, FX_LABEL, STATE_NOTE, count, describeSpend, money, orUnknown, percent, ratio, spendSegments } from "../ads-read.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const CHANNEL_COLOR = { META: "var(--mx-chart-1)", TIKTOK: "var(--mx-chart-4)", GOOGLE_ADS: "var(--mx-chart-2)" } as const;

/* Ads overview from the store's own accounts. Spend is the Money ad-spend line. What each platform reports and the Shopify
   orders the Metrico Pixel credits to a channel are different measures: shown apart, never added. */
export function LiveAdsOverview({ storeId, timeZone }: { storeId: string; timeZone: string }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<AdsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsOverview(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the Ads overview."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  if (error) return <EmptyState title="Could not load the Ads overview" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />;
  if (!data) return <EmptyState title="Loading…" />;
  if (data.state === "BLOCKED") {
    return (
      <div className="mx-stack" data-testid="ads-blocked">
        <strong>Choose an ad channel first</strong>
        <p style={{ margin: 0 }}>Your plan includes one ad channel and none is chosen yet, so ad spend is Unknown rather than 0.</p>
        <div><Link className="mx-button mx-button-primary" href="/app/integrations">Choose an ad channel</Link></div>
      </div>
    );
  }
  if (data.state === "NO_AD_ACCOUNT") return <EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see your ad spend." action={<Link className="mx-card-link" href="/app/integrations">Open Connections</Link>} />;

  const cur = data.currency;
  const total = describeSpend(data.spend, cur);
  const segments = spendSegments(data.channels);
  const quality: Column<AdsChannel>[] = [
    { key: "p", header: "Platform", render: (c) => <ChannelChip channel={CHANNEL_KEY[c.provider]}>{c.displayLabel}</ChannelChip> },
    { key: "f", header: "Freshness", render: (c) => <span data-testid={`freshness-${c.provider}`}><Badge tone={c.dataQuality.freshness.state === "FRESH" ? "success" : c.dataQuality.freshness.state === "STALE" ? "warning" : "neutral"}>{FRESHNESS_LABEL[c.dataQuality.freshness.state]}</Badge>{c.dataQuality.freshness.latestSyncedAt ? <span className="mx-note"> last sync {formatStoreDate(c.dataQuality.freshness.latestSyncedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span> : null}</span> },
    { key: "x", header: "Currency", render: (c) => FX_LABEL[c.dataQuality.fx.state] },
    { key: "g", header: "Not available from this platform", render: (c) => (c.dataQuality.capabilityGaps.length ? <ul className="mx-plain">{c.dataQuality.capabilityGaps.map((g) => <li key={g.metric} className="mx-note"><strong>{g.metric}:</strong> {g.reason}{g.consequence ? ` ${g.consequence}` : ""}</li>)}</ul> : "None") },
    { key: "i", header: "Notes", render: (c) => (c.dataQuality.items.length ? <ul className="mx-plain">{c.dataQuality.items.map((i, n) => <li key={`${i.code ?? n}`} className="mx-note">{i.message ?? i.code}</li>)}</ul> : "None") },
  ];

  return (
    <div className="mx-stack" data-testid="ads-overview-live">
      <p className="mx-note" style={{ margin: 0 }}>Real data from your ad accounts. Ad spend equals the Ad spend line in Money.</p>
      <section aria-label="Ad spend">
        <div className="mx-grid">
          <KpiTile label="Ad spend" state={data.spend.state === "KNOWN" && data.spend.amount !== null ? { kind: "number", value: data.spend.amount } : { kind: "unknown" }} format={(n) => money(n, cur)} hint={total.atLeast ?? "All channels"} />
          {data.channels.filter((c) => c.connected).map((c) => {
            const s = describeSpend(c.spend, cur);
            return <KpiTile key={c.provider} label={`${c.displayLabel} spend`} state={c.spend.state === "KNOWN" && c.spend.amount !== null ? { kind: "number", value: c.spend.amount } : { kind: "unknown" }} format={(n) => money(n, cur)} hint={s.atLeast ?? undefined} />;
          })}
        </div>
      </section>

      {segments.length ? (
        <Card title="Spend by channel">
          <Donut
            ariaLabel={`Ad spend by channel: ${segments.map((c) => `${c.displayLabel} ${money(c.spend.amount!, cur)}`).join(", ")}`}
            centerValue={money(segments.reduce((a, c) => a + c.spend.amount!, 0), cur)}
            centerLabel="known spend"
            segments={segments.map((c) => ({ label: c.displayLabel, value: c.spend.amount!, color: CHANNEL_COLOR[c.provider], display: money(c.spend.amount!, cur) }))}
          />
        </Card>
      ) : null}

      <div className="mx-grid mx-grid-2" data-testid="channel-results">
        {data.channels.filter((c) => c.connected).map((c) => <ChannelResults key={c.provider} c={c} currency={cur} />)}
      </div>
      <PlatformVsStoreCard channels={data.channels} currency={cur} />
      {data.channels.some((c) => c.connected && c.providerReported.roasDrivers !== undefined) ? <RoasDriversCard channels={data.channels} currency={cur} /> : null}

      {storeId ? <CompetitorsCard storeId={storeId} /> : null}

      <p className="mx-note" data-testid="first-party-coverage" style={{ margin: 0 }}>
        {data.firstParty.coverage === null ? "No orders in this period yet." : `${percent(data.firstParty.coverage)} of orders (${count(data.firstParty.ordersWithEvidence)} of ${count(data.firstParty.orders)}) have attribution evidence from the Metrico Pixel.`} {data.firstParty.note}
      </p>

      <Card title="Data quality by platform" padded={false}>
        <DataTable caption="Data quality by platform" rows={data.channels.filter((c) => c.connected)} rowKey={(c) => c.provider} columns={quality} empty={<EmptyState title="No connected platform" />} />
      </Card>
    </div>
  );
}

function ChannelResults({ c, currency }: { c: AdsChannel; currency: string }) {
  const pr = c.providerReported, sh = c.shopify;
  return (
    <Card title={c.displayLabel}>
      <div className="mx-stack" data-testid={`channel-${c.provider}`}>
        <section aria-label={`${c.displayLabel}: reported by the platform`} data-testid={`reported-${c.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{pr.label}</h3>
          <p className="mx-note" style={{ margin: 0 }}>{pr.note}</p>
          <dl className="mx-finding-meta">
            <div><dt>Purchases</dt><dd>{orUnknown(pr.purchases, count)}</dd></div>
            <div><dt>Purchase value</dt><dd>{orUnknown(pr.purchaseValue, (n) => money(n, currency))}</dd></div>
            <div><dt>ROAS</dt><dd>{orUnknown(pr.roas, ratio)}</dd></div>
            <div><dt>Clicks</dt><dd>{orUnknown(pr.clicks, count)}</dd></div>
            <div><dt>Click-through rate</dt><dd>{orUnknown(pr.ctr, percent)}</dd></div>
          </dl>
        </section>
        <section aria-label={`${c.displayLabel}: Shopify orders credited by the Metrico Pixel`} data-testid={`shopify-${c.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{sh.label} <Badge tone={sh.state === "KNOWN" ? "success" : sh.state === "PARTIAL" ? "warning" : "neutral"}>{sh.state === "KNOWN" ? "Complete" : sh.state === "PARTIAL" ? "Partial" : "Unknown"}</Badge></h3>
          <p className="mx-note" style={{ margin: 0 }}>{sh.note}{STATE_NOTE[sh.state] ? ` ${STATE_NOTE[sh.state]}.` : ""}</p>
          <dl className="mx-finding-meta">
            <div><dt>Orders</dt><dd>{orUnknown(sh.orders, count)}</dd></div>
            <div><dt>Revenue</dt><dd>{orUnknown(sh.revenue, (n) => money(n, currency))}</dd></div>
            <div><dt>ROAS</dt><dd>{orUnknown(sh.roas, ratio)}</dd></div>
          </dl>
        </section>
      </div>
    </Card>
  );
}

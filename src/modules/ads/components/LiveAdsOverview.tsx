"use client";

import { noCampaigns, type CampaignCounts } from "../no-campaigns";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Button, Card, ChannelChip, DataTable, EmptyState, KpiTile, type Column, LoadingState, figure } from "@/shared/design-system";
import { CollapsibleSection } from "@/shared/design-system/kit";
import { AdsDataQuality } from "./AdsDataQuality";
import type { ReactNode } from "react";
import { LiveTopCreatives } from "./LiveTopCreatives";
import { PreviousPeriodOnly } from "@/shared/filters/Comparison";
import { useSharedFilters } from "@/shared/filters/useSharedFilters";
import { itemText } from "@/modules/business-performance/ad-freshness.model";
import { humanize } from "../ads-detail.model";
import { CompetitorsCard } from "./CompetitorsCard";
import { RoasDriversCard } from "./RoasDriversCard";
import { PlatformVsStoreCard } from "./PlatformVsStoreCard";
import { AdFundsAlert, AdFundsCard } from "./AdFunds";
import { AdsPerformance } from "./AdsPerformance";
import { PlatformVsShopifyCard } from "./PlatformVsShopifyCard";
import { getAdsBoard, liveBoardOf, type LiveBoard } from "../ads-board.api";
import { ADS_ICON } from "./ads-icons";
import { SpendByChannelCard } from "./SpendByChannelCard";
import { adsTotals } from "../ads-totals";
import { getAdsOverview, type AdsChannel, type AdsOverview } from "../ads-read.api";
import { FX_LABEL, STATE_NOTE, count, describeSpend, money, orUnknown, percent, ratio, spendSegments } from "../ads-read.model";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;

/* Ads overview from the store's own accounts. Spend is the Money ad-spend line. What each platform reports and the Shopify
   orders the Metrico Pixel credits to a channel are different measures: shown apart, never added. */
export function LiveAdsOverview({ storeId, timeZone, campaigns = null, manager, more, onCreatives }: { storeId: string; timeZone: string; /** From the ad manager table, which reads them. */ campaigns?: CampaignCounts; /** The ad manager table, drawn under the driver tiles like the sample page. */ manager?: ReactNode; /** What goes under the closed More section, with what this page puts there itself. */ more?: ReactNode; /** Opens the creatives. */ onCreatives?: () => void }) {
  const { filters } = useSharedFilters();
  const [data, setData] = useState<AdsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [board, setBoard] = useState<LiveBoard | null | undefined>(undefined); // null: the server has nothing to draw
  const [boardError, setBoardError] = useState<string | null>(null);
  const [boardAttempt, setBoardAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setBoard(undefined); setBoardError(null);
    getAdsBoard(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setBoard(liveBoardOf(d)); })
      .catch((e: unknown) => { if (!cancelled) setBoardError(e instanceof Error ? e.message : "Could not load the ROAS block."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, boardAttempt]);
  useEffect(() => {
    let cancelled = false;
    setData(null); setError(null);
    getAdsOverview(storeId, { from: filters.from, to: filters.to })
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the Ads overview."); });
    return () => { cancelled = true; };
  }, [storeId, filters.from, filters.to, attempt]);

  const alone = (node: ReactNode) => <div className="mx-stack">{manager}{node}<More>{more}</More></div>;
  if (error) return alone(<EmptyState title="Could not load the Ads overview" description={error} action={<Button onClick={() => setAttempt(attempt + 1)}>Try again</Button>} />);
  if (!data) return alone(<LoadingState />);
  if (data.state === "BLOCKED") {
    return alone(
      <div className="mx-stack" data-testid="ads-blocked">
        <strong>Choose an ad channel first</strong>
        <p style={{ margin: 0 }}>Your plan includes one ad channel and none is chosen yet, so ad spend is Unknown rather than 0.</p>
        <div><Link className="mx-button mx-button-primary" href="/app/integrations">Choose an ad channel</Link></div>
      </div>,
    );
  }
  if (data.state === "NO_AD_ACCOUNT") return alone(<EmptyState title="No ad account connected" description="Connect Meta, TikTok or Google Ads to see your ad spend." action={<Link className="mx-card-link" href="/app/integrations">Open Connections</Link>} />);

  const cur = data.currency, none = noCampaigns(data.channels, campaigns);
  const total = describeSpend(data.spend, cur);
  const segments = spendSegments(data.channels);
  const quality: Column<AdsChannel>[] = [
    { key: "p", header: "Platform", render: (c) => <ChannelChip channel={CHANNEL_KEY[c.provider]}>{c.displayLabel}</ChannelChip> },
    { key: "x", header: "Currency", render: (c) => FX_LABEL[c.dataQuality.fx.state] },
    { key: "g", header: "Not available from this platform", render: (c) => (c.dataQuality.capabilityGaps.length ? <ul className="mx-plain">{c.dataQuality.capabilityGaps.map((g) => <li key={g.metric} className="mx-note"><strong>{humanize(g.metric)}:</strong> {g.reason}{g.consequence ? ` ${g.consequence}` : ""}</li>)}</ul> : "None") },
    { key: "i", header: "Notes", render: (c) => (notesOf(c).length ? <ul className="mx-plain">{notesOf(c).map((i, n) => <li key={`${i.code}-${n}`} className="mx-note">{i.message ? itemText({ message: i.message }, filters.to) : i.code}</li>)}</ul> : "None") },
  ];

  const knownSpend = data.spend.state === "KNOWN" ? data.spend.amount : null;
  const driversCard = data.channels.some((c) => c.connected && c.providerReported.roasDrivers !== undefined) ? <RoasDriversCard channels={data.channels} currency={cur} /> : null;
  const spark = (key: keyof LiveBoard["spendByDay"]) => board?.spendByDay[key];
  const top = adsTotals(data.channels, knownSpend);
  // A removed channel stays in the list while it has spend in the period, so the rows make up the total.
  const connected = data.channels.filter((c) => c.connected || c.spend.knownAmount > 0);
  const knownTotal = segments.reduce((a, c) => a + c.spend.amount!, 0);
  const channelsCard = (
    <SpendByChannelCard
      format={(n) => money(n, cur)} total={money(knownTotal, cur)} totalLabel={knownSpend !== null ? "total spend" : "known spend"}
      rows={connected.map((c) => ({ channel: CHANNEL_KEY[c.provider], label: c.displayLabel, spend: c.spend.state === "KNOWN" ? c.spend.amount : null, note: describeSpend(c.spend, cur).atLeast, roas: c.providerReported.roas, daily: board?.spendByDay[CHANNEL_KEY[c.provider]], detail: reportedWords(c, cur) }))}
    />
  );
  return (
    <PreviousPeriodOnly><div className="mx-stack" data-testid="ads-overview-live">
      {none ? <p className="mx-fix" style={{ margin: 0 }} role="status" data-testid="no-campaigns">{none.text}</p> : null}
      <AdFundsAlert key={`funds-alert-${storeId}`} storeId={storeId} />
      <div className="mx-ads-kpis" data-testid="ads-kpis">
        <KpiTile icon={ADS_ICON.spend} label="Total spend" state={knownSpend !== null ? { kind: "number", value: knownSpend } : { kind: "unknown" }} format={(n) => money(n, cur)} hint={total.atLeast ?? "All platforms"} spark={spark("all")} sparkColor="var(--mx-chart-1)" />
        <KpiTile icon={ADS_ICON.roas} label="Platform-reported ROAS" state={top.roas !== null ? { kind: "number", value: top.roas } : { kind: "unknown" }} format={ratio} hint="As the platforms count it, not your store orders" />
        <KpiTile icon={ADS_ICON.conversions} label="Conversions" state={top.purchases !== null ? { kind: "number", value: top.purchases } : { kind: "unknown" }} format={count} hint="As the ad platforms count them" />
        <KpiTile icon={ADS_ICON.cost} label="Cost per purchase" state={top.costPerPurchase !== null ? { kind: "number", value: top.costPerPurchase } : { kind: "unknown" }} format={(n) => money(n, cur)} hint="Spend over platform purchases" />
      </div>
      {board ? <AdsPerformance quiet={none?.all} board={board.views} channels={channelsCard} manager={manager} fatigueLabel="Ads with fatigue symptoms" /> : (
        <>
          {boardError ? <EmptyState title="Could not load the ROAS block" description={boardError} action={<Button onClick={() => setBoardAttempt(boardAttempt + 1)}>Try again</Button>} />
            : board === undefined ? <LoadingState /> : <EmptyState title="No ROAS to show" description="There is no connected ad account to work it out from." />}
          {/* These come with the overview, so they stay when the block above could not be loaded. */}
          {channelsCard}
          {manager}
        </>
      )}
      <AdFundsCard key={`funds-${storeId}`} storeId={storeId} />
      <PlatformVsShopifyCard storeId={storeId} channels={data.channels} currency={cur} />
      <section aria-label="Top creatives this week" data-testid="ads-top-creatives"><LiveTopCreatives storeId={storeId} currency={cur} timeZone={timeZone} onAll={onCreatives} /></section>
      <AdsDataQuality storeId={storeId} channels={connected} timeZone={timeZone} />

      <More>
      <p className="mx-note" style={{ margin: 0 }}>Ad spend here equals the Ad spend line in Money.</p>
      <Card title="What each platform cannot report, and its notes" padded={false}>
        <DataTable caption="What each platform cannot report" rows={connected} rowKey={(c) => c.provider} columns={quality} empty={<EmptyState title="No connected platform" />} />
      </Card>
      {driversCard}
      <PlatformVsStoreCard channels={data.channels} currency={cur} />
      <div className="mx-grid mx-grid-2" data-testid="channel-results">
        {connected.map((c) => <ChannelResults key={c.provider} c={c} currency={cur} />)}
      </div>
      {storeId ? <CompetitorsCard storeId={storeId} /> : null}
      <p className="mx-note" data-testid="first-party-coverage" style={{ margin: 0 }}>
        {data.firstParty.coverage === null ? "No orders in this period yet." : `${percent(data.firstParty.coverage)} of orders (${count(data.firstParty.ordersWithEvidence)} of ${count(data.firstParty.orders)}) have attribution evidence from the Metrico Pixel.`} {data.firstParty.note}
      </p>
      {more}
      </More>
    </div></PreviousPeriodOnly>
  );
}

/** Everything a merchant does not need every day, closed and not read until it is opened. */
/** The notes the column beside them does not already say: the server repeats each missing metric as a note. */
const notesOf = (c: AdsChannel) => c.dataQuality.items.filter((i) => !c.dataQuality.capabilityGaps.some((g) => i.message?.startsWith(`${g.metric} is not available from`)));
const More = ({ children }: { children: ReactNode }) => <CollapsibleSection id="ads-more" index={9} title="More from your ad accounts" defaultOpen={false} lazy><div className="mx-stack" data-testid="ads-more">{children}</div></CollapsibleSection>;

/** What the platform says it drove, leaving out what it does not report. */
function reportedWords(c: AdsChannel, cur: string): string | null {
  const { purchases, purchaseValue } = c.providerReported;
  return [purchases === null ? null : `${count(purchases)} platform purchases`, purchaseValue === null ? null : `${money(purchaseValue, cur)} reported revenue`].filter(Boolean).join(" · ") || null;
}

function ChannelResults({ c, currency }: { c: AdsChannel; currency: string }) {
  const pr = c.providerReported, sh = c.shopify;
  const said = [pr.purchases, pr.purchaseValue, pr.roas, pr.clicks, pr.ctr].some((v) => v !== null), credited = [sh.orders, sh.revenue, sh.roas].some((v) => v !== null);
  return (
    <Card title={c.displayLabel}>
      <div className="mx-stack" data-testid={`channel-${c.provider}`}>
        <section aria-label={`${c.displayLabel}: reported by the platform`} data-testid={`reported-${c.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{pr.label}</h3>
          <p className="mx-note" style={{ margin: 0 }}>{pr.note}</p>
          {said ? <dl className="mx-finding-meta">
            <div><dt>Purchases</dt><dd>{figure(orUnknown(pr.purchases, count))}</dd></div>
            <div><dt>Purchase value</dt><dd>{figure(orUnknown(pr.purchaseValue, (n) => money(n, currency)))}</dd></div>
            <div><dt>ROAS</dt><dd>{figure(orUnknown(pr.roas, ratio))}</dd></div>
            <div><dt>Clicks</dt><dd>{figure(orUnknown(pr.clicks, count))}</dd></div>
            <div><dt>Click-through rate</dt><dd>{figure(orUnknown(pr.ctr, percent))}</dd></div>
          </dl> : <p className="mx-note" style={{ margin: 0 }}>No figures from this platform in these dates.</p>}
        </section>
        <section aria-label={`${c.displayLabel}: Shopify orders credited by the Metrico Pixel`} data-testid={`shopify-${c.provider}`}>
          <h3 className="mx-section-title" style={{ margin: 0 }}>{sh.label}{sh.state === "UNKNOWN" ? null : <> <Badge tone={sh.state === "KNOWN" ? "success" : "warning"}>{sh.state === "KNOWN" ? "Complete" : "Partial"}</Badge></>}</h3>
          <p className="mx-note" style={{ margin: 0 }}>{sh.note}{STATE_NOTE[sh.state] ? ` ${STATE_NOTE[sh.state]}.` : ""}</p>
          {credited ? <dl className="mx-finding-meta">
            <div><dt>Orders</dt><dd>{figure(orUnknown(sh.orders, count))}</dd></div>
            <div><dt>Revenue</dt><dd>{figure(orUnknown(sh.revenue, (n) => money(n, currency)))}</dd></div>
            <div><dt>ROAS</dt><dd>{figure(orUnknown(sh.roas, ratio))}</dd></div>
          </dl> : null}
        </section>
      </div>
    </Card>
  );
}

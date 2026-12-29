"use client";

import { Badge, ChannelChip, KpiTile, figure } from "@/shared/design-system";
import type { AdsEntityItem } from "../ads-read.api";
import { breakEvenView, metadataRows, metricRows } from "../ads-detail.model";
import { BreakEvenCard } from "./BreakEvenCard";
import { AdPerformanceChart, type ChartScope } from "./AdPerformanceChart";
import { CampaignFunnelCard, CampaignRetentionCard } from "./CampaignDiagnosis";

const CHANNEL_KEY = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" } as const;
const KIND_LABEL = { CAMPAIGN: "Campaign", GROUP: "Ad group", AD: "Ad", CREATIVE: "Creative" } as const;

/* Everything the platform reported about one campaign, ad group, ad or creative, so the merchant does not need Ads Manager: the figures with how they moved
   against the previous period, a daily chart, the platform's own facts about it and what Metrico can and cannot say. Numbers are the platform's, not Shopify's. */
export function AdEntityPanel({ storeId, item, currency, chart, figures = true }: { storeId: string; item: AdsEntityItem; currency: string; /** The scope the daily endpoint can filter on. A creative has none yet. */ chart: ChartScope | null; /** Off where the figures already stand beside it. */ figures?: boolean }) {
  const e = item.entity;
  const cur = item.currency ?? currency;
  const rows = metricRows(item, cur);
  const facts = metadataRows(e.metadata, cur);
  const status = e.effectiveStatus ?? e.status;
  return (
    <div className="mx-stack" data-testid="ad-entity-panel" data-kind={e.kind}>
      {figures ? <div className="mx-stack" style={{ gap: "var(--mx-space-2)" }}>
        <p style={{ margin: 0 }}><ChannelChip channel={CHANNEL_KEY[item.channel.provider]}>{item.channel.displayLabel}</ChannelChip> <Badge tone="neutral">{KIND_LABEL[e.kind]}</Badge>{status ? <> <Badge tone="neutral">{status.toLowerCase()}</Badge></> : null}</p>
        {e.campaign || e.group ? <p className="mx-note" style={{ margin: 0 }}>{[e.campaign ? `Campaign: ${e.campaign.name}` : null, e.group ? `Ad group: ${e.group.name}` : null].filter(Boolean).join(" · ")}</p> : null}
        <p className="mx-note" style={{ margin: 0 }}>Account: {e.account.name}</p>
      </div> : null}
      <BreakEvenCard view={breakEvenView(item.breakEven)} />
      {figures ? <section aria-label="Figures" data-testid="ad-entity-figures">
        <div className="mx-grid">
          {rows.map((r) => (
            <KpiTile key={r.key} label={r.label} state={r.known ? { kind: "number", value: 0 } : { kind: "unknown" }} format={() => r.value} delta={r.change ? { text: r.change.text, direction: r.change.direction, neutral: r.change.good === null || r.key === "spend" } : undefined} />
          ))}
        </div>
        <p className="mx-note" style={{ margin: 0 }}>Reported by the ad platform. Purchases, value and ROAS are the platform&apos;s own counting, not Shopify orders or revenue.</p>
      </section> : null}
      {chart ? <section aria-label="Day by day"><h3 className="mx-section-title">Day by day</h3><AdPerformanceChart storeId={storeId} scope={chart} title={`${KIND_LABEL[e.kind]} by day`} testid="ad-entity-chart" /></section>
        : <p className="mx-note" style={{ margin: 0 }} data-testid="ad-entity-no-chart">A day-by-day chart is not available for a creative yet: the daily data cannot be filtered by creative.</p>}
      {e.kind === "CAMPAIGN" ? (
        <>
          <CampaignFunnelCard storeId={storeId} campaignId={e.id} />
          <CampaignRetentionCard storeId={storeId} provider={item.channel.provider} providerEntityId={e.providerEntityId} currency={cur} />
        </>
      ) : null}
      {facts.length ? (
        <section aria-label="From the platform" data-testid="ad-entity-facts">
          <h3 className="mx-section-title">From the platform</h3>
          <dl className="mx-kv-grid">{facts.map((f) => <div key={f.key}><dt>{f.label}</dt><dd>{figure(f.value)}</dd></div>)}</dl>
        </section>
      ) : null}
      {item.intelligence.signals.length || item.intelligence.limitations.length ? (
        <section aria-label="What Metrico can say" data-testid="ad-entity-signals">
          <h3 className="mx-section-title">What Metrico can say</h3>
          <p className="mx-note" style={{ margin: 0 }}>Confidence: {item.intelligence.confidence.toLowerCase()}</p>
          {item.intelligence.signals.length ? <ul className="mx-plain">{item.intelligence.signals.map((s) => <li key={s.code}><Badge tone={s.severity === "HIGH" ? "danger" : s.severity === "WARNING" ? "warning" : "neutral"}>{s.severity.toLowerCase()}</Badge> {s.conclusion}</li>)}</ul> : null}
          {item.intelligence.limitations.length ? <ul className="mx-plain" aria-label="Limits of this data">{item.intelligence.limitations.map((l) => <li key={l} className="mx-note">{l}</li>)}</ul> : null}
        </section>
      ) : null}
    </div>
  );
}

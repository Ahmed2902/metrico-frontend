"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getCreativeAnalyticsDetail } from "../ads-analytics.api";
import type {
  CreativeVideoRetention,
  CreativeVideoRetentionPeriod,
  CreativeVideoRetentionStage,
} from "../ads-analytics.types";
import { advertisingDetailHref, advertisingRangeFromSearchParams } from "../advertising-range";
import { AdvertisingNav } from "./AdvertisingNav";
import { CreativePreview } from "./CreativePreview";

export function CreativeRetentionDetailScreen({ creativeId }: { creativeId: string }) {
  const searchParams = useSearchParams();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const range = advertisingRangeFromSearchParams(searchParams);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}:${range.accountId ?? "all"}`;
  const creative = useApiResource(
    storeId ? `creative-analytics-detail:${storeId}:${creativeId}:${rangeKey}` : null,
    () => getCreativeAnalyticsDetail(storeId!, creativeId, range),
  );
  const listHref = advertisingDetailHref("/app/ads/creatives", range, range.accountId);

  if (!store) return null;

  if (creative.loading && !creative.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · creative" title="Reading creative evidence…" description="Loading Meta delivery and format-specific evidence." />
        <AdvertisingNav />
        <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
      </div>
    );
  }

  if (creative.error || !creative.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · creative" title="Creative evidence" description="Observed Meta creative delivery evidence." actions={<Link className="secondary-button" href={listHref}>Back to creatives</Link>} />
        <AdvertisingNav />
        <StatePanel tone="error" title="Creative analytics could not be loaded." description={creative.error ?? "No creative analytics response was returned."} action={<button className="secondary-button" type="button" onClick={() => void creative.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = creative.data;
  const retention = data.videoRetention;
  const title = data.entity.title ?? data.entity.name ?? "Untitled creative";
  const hasVideoEvidence = Boolean(retention && retention.status !== "NOT_VIDEO");
  const isVideo = Boolean(data.entity.videoId) || hasVideoEvidence;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · creative"
        title={title}
        description={isVideo ? "Meta delivery performance plus observed video-retention checkpoints. Retention is descriptive and does not identify semantic hook, body or CTA quality." : "Meta delivery performance for this non-video creative. Video-retention diagnostics are intentionally not applied."}
        actions={<><Link className="secondary-button" href={listHref}>Back to creatives</Link><button className="secondary-button" type="button" onClick={() => void creative.reload()}>Refresh</button></>}
      />

      <AdvertisingNav />

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="META" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>Creative {data.entity.metaCreativeId}</span></div>
        <div className="v1-context-caveat"><span>Previous</span><strong>{data.window.comparison.from} → {data.window.comparison.to}</strong></div>
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Creative</span><h2>Asset context</h2></div><SourceBadge source="META" /></div>
          <div className="grid gap-5 md:grid-cols-[180px_1fr]">
            <CreativePreview thumbnailUrl={data.entity.thumbnailUrl} imageUrl={data.entity.imageUrl} alt={title} className="min-h-44 rounded-2xl" />
            <div className="space-y-4">
              <div><span className="text-xs uppercase tracking-[0.16em] opacity-55">Primary text</span><p className="mt-1 text-sm leading-6 opacity-80">{data.entity.body ?? "No primary text was returned for this creative."}</p></div>
              <div className="grid gap-3 sm:grid-cols-2"><EvidenceFact label="Format" value={isVideo ? "Video" : "Non-video"} /><EvidenceFact label="CTA" value={titleCase(data.entity.callToActionType)} /><EvidenceFact label="Video ID" value={data.entity.videoId ?? (hasVideoEvidence ? "Dynamic / asset-feed video" : "Not applicable")} /><EvidenceFact label="Destination" value={data.entity.linkUrl ?? "No link returned"} /></div>
            </div>
          </div>
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Provider performance</span><h2>Current window</h2></div><SourceBadge source="META" /></div>
          <div className="v1-evidence-list">
            <div><strong>{formatMoney(data.current.spend, data.currency)}</strong><span>Spend</span></div>
            <div><strong>{formatPercent(data.current.ctr)}</strong><span>CTR · {formatNumber(data.current.clicks)} clicks</span></div>
            <div><strong>{formatRatio(data.current.providerRoas)}</strong><span>Provider ROAS</span></div>
            <div><strong>{formatNumber(data.current.purchases)}</strong><span>Meta-attributed purchases</span></div>
          </div>
        </aside>
      </div>

      {!retention ? (
        <StatePanel eyebrow="VIDEO RETENTION" title="Retention evidence is unavailable for this response." description="Re-sync Meta, then refresh this creative." />
      ) : retention.status === "NOT_VIDEO" ? (
        <StatePanel eyebrow="VIDEO RETENTION" title="Not applicable to this creative." description="This is a non-video asset, so Stride does not calculate video plays, retention checkpoints or drop-off stages. Spend, CTR, ROAS and purchase evidence remain available." />
      ) : (
        <VideoRetentionSurface retention={retention} />
      )}

      <section className="v1-kpi-grid">
        <AnalyticsKpi source="META" label="Spend" value={formatMoney(data.current.spend, data.currency)} change={data.change.spend} detail="Meta provider spend for ads using this creative" />
        <AnalyticsKpi source="META" label="Provider ROAS" value={formatRatio(data.current.providerRoas)} change={data.change.providerRoas} detail="Meta-attributed purchase value ÷ spend" />
        <AnalyticsKpi source="META" label="CTR" value={formatPercent(data.current.ctr)} change={data.change.ctr} detail={`${formatNumber(data.current.clicks)} clicks · ${formatNumber(data.current.impressions)} impressions`} />
        <AnalyticsKpi source="META" label="Purchases" value={formatNumber(data.current.purchases)} change={data.change.purchases} detail={`${formatMoney(data.current.purchaseValue, data.currency)} provider-attributed value`} />
      </section>

      <section className="v1-source-footer">
        <div><span>Interpretation</span><strong>Observed Meta creative evidence</strong><small>{isVideo ? "Retention checkpoints describe where viewers stopped progressing through the video. They do not identify the semantic hook, body, proof or CTA, and they do not imply causality." : "This creative is non-video, so Stride limits interpretation to provider delivery evidence such as spend, CTR, ROAS and purchases. No video-retention claim is made."}</small></div>
        <SourceLegend />
      </section>
    </div>
  );
}

function VideoRetentionSurface({ retention }: { retention: CreativeVideoRetention }) {
  const current = retention.current;
  const comparison = retention.comparison;
  return (
    <section className="v1-data-surface">
      <div className="v1-data-toolbar"><div><span>Observed video behavior</span><h2>Retention checkpoints</h2></div><StatusBadge status={retention.status} tone={retentionStatusTone(retention.status)} /></div>
      <div className="v1-kpi-grid">
        <RetentionKpi label="Video starts" value={current ? formatNumber(current.videoStarts) : "Unavailable"} />
        <RetentionKpi label="25% reached" value={current ? formatPercent(current.rates.to25) : "Unavailable"} />
        <RetentionKpi label="50% reached" value={current ? formatPercent(current.rates.to50) : "Unavailable"} />
        <RetentionKpi label="Completed" value={current ? formatPercent(current.rates.completion) : "Unavailable"} />
      </div>
      {current ? <RetentionStages current={current} comparison={comparison} /> : <p className="data-footnote compact">No current-window video-retention denominator was available.</p>}
      <p className="data-footnote compact">{retention.evidenceQuality} provider evidence · {retention.status === "READY" && current?.largestDropStage ? `largest observed checkpoint loss: ${retentionStageLabel(current.largestDropStage)}` : "no checkpoint-stage diagnosis is asserted"}.</p>
    </section>
  );
}

function RetentionStages({ current, comparison }: { current: CreativeVideoRetentionPeriod; comparison: CreativeVideoRetentionPeriod | null }) {
  const rows: Array<{ label: string; value: number | null; previous: number | null }> = [
    { label: "Start → 25%", value: current.rates.to25, previous: comparison?.rates.to25 ?? null },
    { label: "25% → 50%", value: ratio(current.p50, current.p25), previous: comparison ? ratio(comparison.p50, comparison.p25) : null },
    { label: "50% → 75%", value: ratio(current.p75, current.p50), previous: comparison ? ratio(comparison.p75, comparison.p50) : null },
    { label: "75% → 95%", value: ratio(current.p95, current.p75), previous: comparison ? ratio(comparison.p95, comparison.p75) : null },
    { label: "95% → 100%", value: ratio(current.p100, current.p95), previous: comparison ? ratio(comparison.p100, comparison.p95) : null },
  ];
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Checkpoint</th><th>Current progression</th><th>Previous progression</th></tr></thead><tbody>{rows.map((row) => <tr key={row.label}><td>{row.label}</td><td>{formatPercent(row.value)}</td><td>{formatPercent(row.previous)}</td></tr>)}</tbody></table></div>;
}

function ratio(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : null;
}

function retentionStageLabel(stage: CreativeVideoRetentionStage) {
  if (stage === "START_TO_25") return "Start–25%";
  if (stage === "P25_TO_50") return "25–50%";
  if (stage === "P50_TO_75") return "50–75%";
  if (stage === "P75_TO_95") return "75–95%";
  return "95–100%";
}

function retentionStatusTone(status: CreativeVideoRetention["status"]) {
  if (status === "READY") return "good" as const;
  if (status === "INCONSISTENT_PROVIDER_DATA") return "danger" as const;
  return "warn" as const;
}

function EvidenceFact({ label, value }: { label: string; value: string }) {
  return <div className="v1-provider-row"><span>{label}</span><div><strong>{value || "Unavailable"}</strong></div></div>;
}

function RetentionKpi({ label, value }: { label: string; value: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>Observed Meta video evidence</small></div>;
}

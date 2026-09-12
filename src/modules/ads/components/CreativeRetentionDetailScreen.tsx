"use client";

import Link from "next/link";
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
import { AdvertisingNav } from "./AdvertisingNav";

export function CreativeRetentionDetailScreen({ creativeId }: { creativeId: string }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const creative = useApiResource(
    storeId ? `creative-analytics-detail:${storeId}:${creativeId}` : null,
    () => getCreativeAnalyticsDetail(storeId!, creativeId, { days: 30 }),
  );

  if (!store) return null;

  if (creative.loading && !creative.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · creative retention" title="Reading creative evidence…" description="Loading Meta delivery and observed video-retention evidence." />
        <AdvertisingNav />
        <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
      </div>
    );
  }

  if (creative.error || !creative.data) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · creative retention" title="Creative retention" description="Observed Meta video-retention evidence." actions={<Link className="secondary-button" href="/app/ads/creatives">Back to creatives</Link>} />
        <AdvertisingNav />
        <StatePanel tone="error" title="Creative analytics could not be loaded." description={creative.error ?? "No creative analytics response was returned."} action={<button className="secondary-button" type="button" onClick={() => void creative.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = creative.data;
  const retention = data.videoRetention;
  const title = data.entity.title ?? data.entity.name ?? "Untitled creative";
  const preview = data.entity.thumbnailUrl ?? data.entity.imageUrl ?? undefined;
  const hasVideoEvidence = Boolean(retention && retention.status !== "NOT_VIDEO");

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · creative retention"
        title={title}
        description="Meta delivery performance plus observed video retention. Quartile evidence is descriptive; Stride does not rename it hook, body or CTA performance."
        actions={<><Link className="secondary-button" href="/app/ads/creatives">Back to creatives</Link><button className="secondary-button" type="button" onClick={() => void creative.reload()}>Refresh</button></>}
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
            <div className="min-h-44 rounded-2xl border border-zinc-200 bg-zinc-50 bg-cover bg-center dark:border-zinc-800 dark:bg-zinc-900" style={preview ? { backgroundImage: `url(${preview})` } : undefined}>{!preview ? <div className="flex min-h-44 items-center justify-center text-sm opacity-60">No preview returned</div> : null}</div>
            <div className="space-y-4">
              <div><span className="text-xs uppercase tracking-[0.16em] opacity-55">Primary text</span><p className="mt-1 text-sm leading-6 opacity-80">{data.entity.body ?? "No primary text was returned for this creative."}</p></div>
              <div className="grid gap-3 sm:grid-cols-2"><EvidenceFact label="Format" value={data.entity.videoId || hasVideoEvidence ? "Video" : "Non-video"} /><EvidenceFact label="CTA" value={titleCase(data.entity.callToActionType)} /><EvidenceFact label="Video ID" value={data.entity.videoId ?? (hasVideoEvidence ? "Dynamic / asset-feed video" : "Not applicable")} /><EvidenceFact label="Destination" value={data.entity.linkUrl ?? "No link returned"} /></div>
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
        <StatePanel eyebrow="VIDEO RETENTION" title="Retention evidence is unavailable for this response." description="Re-sync Meta after the backend retention endpoint is deployed, then refresh this creative." />
      ) : retention.status === "NOT_VIDEO" ? (
        <StatePanel eyebrow="VIDEO RETENTION" title="This is not a video creative." description="Video plays and quartile retention do not apply. Spend, CTR, ROAS and other creative delivery evidence remain available above." />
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
        <div><span>Interpretation</span><strong>Observed Meta creative evidence</strong><small>Retention drop-off describes where viewers stopped progressing through the video. It does not identify the semantic hook, body, proof or CTA, and it does not imply causality.</small></div>
        <SourceLegend />
      </section>
    </div>
  );
}

function VideoRetentionSurface({ retention }: { retention: CreativeVideoRetention }) {
  const current = retention.current;
  const comparison = retention.comparison;
  const diagnosisAvailable = retention.status === "READY" && current?.largestDropStage;

  return (
    <section className="v1-data-surface">
      <div className="v1-data-toolbar">
        <div><span>Meta video insights</span><h2>Video retention</h2></div>
        <div className="flex flex-wrap items-center gap-2"><StatusBadge status={retention.status} tone={retentionTone(retention.status)} /><StatusBadge status={`${retention.evidenceQuality} EVIDENCE`} tone={qualityTone(retention.evidenceQuality)} /></div>
      </div>

      {current ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <RetentionKpi label="Video plays" value={formatNullableCount(current.plays)} detail={`Diagnosis floor ${formatNumber(retention.minimumDiagnosticPlays)}`} />
            <RetentionKpi label="Reached 25%" value={formatPercent(current.rates.to25)} detail={formatPointChange(retention.change.to25RatePoints)} />
            <RetentionKpi label="Completion" value={formatPercent(current.rates.completion)} detail={formatPointChange(retention.change.completionRatePoints)} />
            <RetentionKpi label="Average watch time" value={formatSeconds(current.averageTimeWatchedSeconds)} detail={formatSecondsChange(retention.change.averageTimeWatchedSeconds)} />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
              <div className="mb-5"><span className="text-xs uppercase tracking-[0.16em] opacity-55">Absolute funnel</span><h3 className="mt-1 text-lg font-semibold">How far viewers progressed</h3></div>
              <RetentionFunnel period={current} />
            </div>

            <div className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
              <div className="mb-5"><span className="text-xs uppercase tracking-[0.16em] opacity-55">Stage continuation</span><h3 className="mt-1 text-lg font-semibold">Where the audience thinned out</h3></div>
              <div className="space-y-3">
                <TransitionRow stage="START_TO_25" rate={current.transitions.startTo25} largest={current.largestDropStage === "START_TO_25"} />
                <TransitionRow stage="P25_TO_50" rate={current.transitions.p25To50} largest={current.largestDropStage === "P25_TO_50"} />
                <TransitionRow stage="P50_TO_75" rate={current.transitions.p50To75} largest={current.largestDropStage === "P50_TO_75"} />
                <TransitionRow stage="P75_TO_100" rate={current.transitions.p75To100} largest={current.largestDropStage === "P75_TO_100"} />
              </div>
              <div className="mt-5 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
                {diagnosisAvailable ? <><strong>Largest observed loss: {stageLabel(current.largestDropStage!)}</strong><p className="mt-1 opacity-70">{formatPercent(current.largestDropRate)} of viewers entering that stage did not reach the next measured checkpoint.</p></> : <><strong>No stage diagnosis</strong><p className="mt-1 opacity-70">{retention.status === "INSUFFICIENT_PLAYS" ? `Stride waits for at least ${retention.minimumDiagnosticPlays} video plays before naming a largest drop-off stage.` : retention.status === "INCONSISTENT_PROVIDER_DATA" ? "Meta returned quartile counts that do not form a valid monotonic funnel." : "The available provider metrics are not sufficient for a stage diagnosis."}</p></>}
              </div>
            </div>
          </div>

          <div className="mt-6 table-wrap">
            <table className="v1-analytics-table">
              <thead><tr><th>Retention checkpoint</th><th>Current</th><th>Previous</th><th>Change</th></tr></thead>
              <tbody>
                <ComparisonRow label="Reached 25%" current={current.rates.to25} comparison={comparison?.rates.to25 ?? null} change={retention.change.to25RatePoints} />
                <ComparisonRow label="Reached 50%" current={current.rates.to50} comparison={comparison?.rates.to50 ?? null} change={retention.change.to50RatePoints} />
                <ComparisonRow label="Reached 75%" current={current.rates.to75} comparison={comparison?.rates.to75 ?? null} change={retention.change.to75RatePoints} />
                <ComparisonRow label="Completed" current={current.rates.completion} comparison={comparison?.rates.completion ?? null} change={retention.change.completionRatePoints} />
              </tbody>
            </table>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <EvidenceFact label="ThruPlays" value={formatNullableCount(current.thruplays)} />
            <EvidenceFact label="30-second views" value={formatNullableCount(current.watched30Seconds)} />
            <EvidenceFact label="95% reached" value={formatPercent(current.rates.to95)} />
          </div>
        </>
      ) : null}

      {retention.limitations.length ? <div className="mt-6 v1-evidence-list">{retention.limitations.map((limitation) => <div key={limitation.code}><strong>{titleCase(limitation.code)}</strong><span>{limitation.message}</span></div>)}</div> : null}
      <p className="data-footnote compact mt-5">{retention.interpretation}</p>
    </section>
  );
}

function RetentionFunnel({ period }: { period: CreativeVideoRetentionPeriod }) {
  const stages = [
    { label: "Plays", count: period.plays, rate: period.plays != null && period.plays > 0 ? 1 : null },
    { label: "25%", count: period.watched25, rate: period.rates.to25 },
    { label: "50%", count: period.watched50, rate: period.rates.to50 },
    { label: "75%", count: period.watched75, rate: period.rates.to75 },
    { label: "95%", count: period.watched95, rate: period.rates.to95 },
    { label: "100%", count: period.watched100, rate: period.rates.completion },
  ];
  return <div className="space-y-3">{stages.map((stage) => <div key={stage.label}><div className="mb-1 flex items-center justify-between gap-3 text-sm"><span>{stage.label}</span><strong>{formatNullableCount(stage.count)} · {formatPercent(stage.rate)}</strong></div><div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"><div className="h-full rounded-full bg-current opacity-70" style={{ width: `${Math.max(0, Math.min(100, (stage.rate ?? 0) * 100))}%` }} /></div></div>)}</div>;
}

function TransitionRow({ stage, rate, largest }: { stage: CreativeVideoRetentionStage; rate: number | null; largest: boolean }) {
  return <div className={`rounded-xl border p-3 ${largest ? "border-zinc-950 dark:border-zinc-100" : "border-zinc-200 dark:border-zinc-800"}`}><div className="flex items-center justify-between gap-3"><span className="text-sm">{stageLabel(stage)}</span><strong>{formatPercent(rate)}</strong></div><p className="mt-1 text-xs opacity-60">{rate == null ? "Provider checkpoint unavailable" : `${formatPercent(1 - rate)} dropped before the next checkpoint`}{largest ? " · largest observed loss" : ""}</p></div>;
}

function ComparisonRow({ label, current, comparison, change }: { label: string; current: number | null; comparison: number | null; change: number | null }) {
  return <tr><td><strong>{label}</strong></td><td>{formatPercent(current)}</td><td>{formatPercent(comparison)}</td><td>{formatPointChange(change)}</td></tr>;
}

function RetentionKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800"><span className="text-xs uppercase tracking-[0.14em] opacity-55">{label}</span><strong className="mt-2 block text-2xl">{value}</strong><small className="mt-1 block opacity-60">{detail}</small></div>;
}

function EvidenceFact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><span className="text-xs uppercase tracking-[0.12em] opacity-50">{label}</span><strong className="mt-1 block break-words text-sm">{value}</strong></div>;
}

function stageLabel(stage: CreativeVideoRetentionStage) {
  if (stage === "START_TO_25") return "Start → 25%";
  if (stage === "P25_TO_50") return "25% → 50%";
  if (stage === "P50_TO_75") return "50% → 75%";
  return "75% → 100%";
}

function formatPointChange(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "No comparison";
  const points = value * 100;
  return `${points > 0 ? "+" : ""}${points.toFixed(1)} pp vs previous`;
}

function formatNullableCount(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? "—" : formatNumber(value);
}

function formatSeconds(value: number | null | undefined) {
  return value == null || !Number.isFinite(value) ? "—" : `${value.toFixed(1)}s`;
}

function formatSecondsChange(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "No comparison";
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}s vs previous`;
}

function retentionTone(status: CreativeVideoRetention["status"]) {
  if (status === "READY") return "good" as const;
  if (status === "INCONSISTENT_PROVIDER_DATA") return "danger" as const;
  return "warn" as const;
}

function qualityTone(quality: CreativeVideoRetention["evidenceQuality"]) {
  if (quality === "HIGH") return "good" as const;
  if (quality === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}

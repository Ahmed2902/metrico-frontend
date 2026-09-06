"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getIntelligenceSnapshot } from "../intelligence.api";
import {
  recommendationKind,
  recommendationsForView,
  severityTone,
  type IntelligenceView,
} from "../intelligence.selectors";
import type { IntelligenceRecommendation } from "../intelligence.types";

const viewCopy: Record<IntelligenceView, { eyebrow: string; title: string; description: string }> = {
  all: {
    eyebrow: "Intelligence · decision feed",
    title: "What deserves investigation now",
    description: "Deterministic findings ranked from real Shopify commerce, Meta advertising and Stride mapping evidence. Every item keeps its limitations and attribution precision visible.",
  },
  opportunities: {
    eyebrow: "Intelligence · opportunities",
    title: "Observed opportunities",
    description: "Historically strong commerce signals that may deserve a controlled paid test when mapping and data quality are sufficient.",
  },
  risks: {
    eyebrow: "Intelligence · risks",
    title: "Observed risks",
    description: "Campaign, creative, economics, mapping and trusted-inventory conflicts derived from historical evidence—not predictions.",
  },
};

export function IntelligenceScreen({ view = "all" }: { view?: IntelligenceView }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const snapshot = useApiResource(
    storeId ? `intelligence:${storeId}` : null,
    () => getIntelligenceSnapshot(storeId!),
  );
  const items = useMemo(
    () => recommendationsForView(snapshot.data?.recommendations ?? [], view),
    [snapshot.data?.recommendations, view],
  );
  const copy = viewCopy[view];

  if (!store) return null;

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={<button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh evidence</button>}
      />

      {snapshot.loading ? <StatePanel eyebrow="STRIDE" title="Evaluating current evidence…" description="Reading completed historical windows and applying deterministic V1 rules." /> : null}
      {snapshot.error ? <StatePanel tone="error" eyebrow="INTELLIGENCE" title="Decision intelligence could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}

      {snapshot.data ? (
        <>
          <section className="v1-recommendation-principles">
            <div><span>Evaluated</span><strong>{relativeTime(snapshot.data.evaluatedAt)}</strong><small>{snapshot.data.windows.decision.from} → {snapshot.data.windows.decision.to}</small></div>
            <div><span>Evidence</span><strong>{formatNumber(snapshot.data.evidence.commerceRows)} commerce rows</strong><small>{formatNumber(snapshot.data.evidence.metaRows)} Meta insight rows</small></div>
            <div><span>Mapping coverage</span><strong>{percent(snapshot.data.evidence.mappingCoverage)}</strong><small>Exact Product × Ads evidence</small></div>
            <div><span>Cost coverage</span><strong>{percent(snapshot.data.evidence.costCoverage)}</strong><small>Controls contribution conclusions</small></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Ranked findings</span><h2>{items.length ? `${formatNumber(items.length)} findings` : "No findings in this view"}</h2></div>
              <div className="flex flex-wrap gap-2">
                <Link className="secondary-button" href="/app/settings/data-quality">Data quality</Link>
                <Link className="secondary-button" href="/app/intelligence/product-ads">Product × Ads</Link>
              </div>
            </div>

            {items.length ? (
              <div className="grid gap-4 p-4">
                {items.map((recommendation) => <RecommendationCard key={`${recommendation.ruleId}:${recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title}`} recommendation={recommendation} />)}
              </div>
            ) : (
              <StatePanel title="No deterministic findings match this view." description="That can mean the evidence is healthy, the thresholds were not crossed, or data-quality limitations prevent a stronger conclusion." />
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function RecommendationCard({ recommendation }: { recommendation: IntelligenceRecommendation }) {
  const kind = recommendationKind(recommendation);
  const entityHref = recommendationHref(recommendation);
  return (
    <article className="v1-recommendation-example">
      <div className="v1-recommendation-example-head">
        <div>
          <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
          <span>{kind} · {titleCase(recommendation.category)}</span>
          <strong>{recommendation.title}</strong>
        </div>
        <SourceBadge source={recommendation.attributionPrecision === "META_PROVIDER" ? "META" : recommendation.attributionPrecision === "EXACT_PRODUCT" ? "MAPPED" : "STRIDE"} />
      </div>

      <div className="v1-recommendation-example-grid">
        <section><span>What happened</span><p>{recommendation.summary}</p></section>
        <section><span>Suggested investigation</span><p>{recommendation.suggestedAction}</p></section>
        <section><span>Evidence quality</span><p>{recommendation.evidenceQuality} · {titleCase(recommendation.attributionPrecision)} · confidence {percent(recommendation.confidenceScore)}</p></section>
        <section><span>Rule</span><p>{recommendation.ruleId} · v{recommendation.ruleVersion} · priority {recommendation.priority.toFixed(2)}</p></section>
      </div>

      {recommendation.limitations.length ? (
        <div className="px-5 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wide">Limitations</span>
          <ul className="mt-2 grid gap-1 text-sm">
            {recommendation.limitations.map((limitation) => <li key={limitation.code}><strong>{limitation.code}:</strong> {limitation.message}</li>)}
          </ul>
        </div>
      ) : null}

      <details className="mx-5 mb-4 rounded-xl border border-[var(--ws-border)] p-3">
        <summary className="cursor-pointer text-sm font-semibold">View backend evidence</summary>
        <EvidenceRows evidence={recommendation.evidence} />
      </details>

      <div className="v1-recommendation-example-actions">
        {entityHref ? <Link href={entityHref}>Open entity evidence →</Link> : null}
        <span className="text-xs opacity-70">Recommendation lifecycle actions are not persisted by backend V1 yet.</span>
      </div>
    </article>
  );
}

function EvidenceRows({ evidence }: { evidence: Record<string, unknown> }) {
  const rows = Object.entries(evidence).slice(0, 18);
  if (!rows.length) return <p className="mt-2 text-sm opacity-70">No additional evidence fields were returned.</p>;
  return (
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {rows.map(([key, value]) => <div key={key}><dt className="text-xs uppercase opacity-60">{titleCase(key)}</dt><dd className="text-sm font-medium">{displayValue(value)}</dd></div>)}
    </dl>
  );
}

function displayValue(value: unknown) {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((item) => displayValue(item)).join(", ");
  return JSON.stringify(value);
}

function percent(value: number) {
  return `${(value * 100).toFixed(0)}%`;
}

function recommendationHref(recommendation: IntelligenceRecommendation) {
  if (recommendation.entityType === "PRODUCT" && recommendation.entityId) return `/app/products/${recommendation.entityId}`;
  if (recommendation.entityType === "CAMPAIGN") return "/app/ads/campaigns";
  if (recommendation.entityType === "AD_SET") return "/app/ads/ad-sets";
  if (recommendation.entityType === "AD") return "/app/ads/ads";
  if (recommendation.entityType === "CREATIVE") return "/app/ads/creatives";
  if (recommendation.entityType === "COLLECTION") return "/app/collections";
  return null;
}

import Link from "next/link";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationKind, severityTone } from "../intelligence.selectors";
import type { IntelligenceRecommendation } from "../intelligence.types";

export function RecommendationCard({
  recommendation,
  lifecycleNote = "Review, dismiss and resolve status is not stored yet; this finding is recomputed from the latest evidence.",
}: {
  recommendation: IntelligenceRecommendation;
  lifecycleNote?: string;
}) {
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
        <SourceBadge source={sourceFor(recommendation)} />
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
        <summary className="cursor-pointer text-sm font-semibold">View detailed evidence</summary>
        <EvidenceRows evidence={recommendation.evidence} />
      </details>

      <div className="v1-recommendation-example-actions">
        {entityHref ? <Link href={entityHref}>Open entity evidence →</Link> : null}
        <span className="text-xs opacity-70">{lifecycleNote}</span>
      </div>
    </article>
  );
}

function sourceFor(recommendation: IntelligenceRecommendation) {
  if (recommendation.attributionPrecision === "META_PROVIDER") return "META" as const;
  if (recommendation.attributionPrecision === "EXACT_PRODUCT") return "MAPPED" as const;
  return "STRIDE" as const;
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

function displayValue(value: unknown): string {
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

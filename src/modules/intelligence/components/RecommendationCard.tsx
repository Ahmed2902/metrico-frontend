import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationKind, severityTone } from "../intelligence.selectors";
import type { DecisionAction, IntelligenceRecommendation } from "../intelligence.types";

export function RecommendationCard({
  recommendation,
  lifecycleState,
  lifecyclePending = false,
  onLifecycleChange,
  scenarioMode = false,
}: {
  recommendation: IntelligenceRecommendation;
  lifecycleState?: RecommendationLifecycleState;
  lifecyclePending?: boolean;
  onLifecycleChange?: (next: RecommendationLifecycleState) => void | Promise<void>;
  scenarioMode?: boolean;
}) {
  const kind = recommendationKind(recommendation);
  const entityHref = scenarioMode ? null : recommendationHref(recommendation);
  const resolvedLifecycleState = lifecycleState ?? recommendation.lifecycleState ?? "OPEN";
  // Keep the shared card safe during a staggered backend/frontend rollout: if an older backend is
  // briefly serving the pre-decision contract, render the conservative existing investigation copy
  // instead of crashing the entire Intelligence workspace on an undefined status value.
  const decisionAction = recommendation.decisionAction ?? "INVESTIGATE";
  const decisionMessage = recommendation.decisionMessage ?? recommendation.suggestedAction;
  const decisionConfidence = recommendation.decisionConfidence ?? recommendation.evidenceQuality;

  return (
    <article className="v1-recommendation-example" data-lifecycle-state={resolvedLifecycleState}>
      <div className="v1-recommendation-example-head">
        <div>
          <StatusBadge status={decisionAction} tone={decisionTone(decisionAction)} />
          <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
          {!scenarioMode && resolvedLifecycleState !== "OPEN" ? <StatusBadge status={resolvedLifecycleState} tone="info" /> : null}
          <span>{kind} · {titleCase(recommendation.category)}</span>
          <strong>{recommendation.title}</strong>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="v1-recommendation-example-grid">
        <section><span>What happened</span><p>{recommendation.summary}</p></section>
        <section><span>What to do</span><p>{decisionMessage}</p></section>
        <section><span>Confidence</span><p><strong>{titleCase(decisionConfidence)} confidence</strong> · {percent(recommendation.confidenceScore)} score · {titleCase(recommendation.evidenceQuality)} evidence · {titleCase(recommendation.attributionPrecision)}</p></section>
        <section><span>Decision basis</span><p>Deterministic rule · no AI/ML · {recommendation.ruleId} · v{recommendation.ruleVersion} · priority {recommendation.priority.toFixed(2)}</p></section>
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
        <div className="flex flex-wrap items-center gap-2">
          {entityHref ? <Link href={entityHref}>Open entity evidence →</Link> : null}
          {!scenarioMode && onLifecycleChange ? (
            <>
              {resolvedLifecycleState === "OPEN" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("REVIEWED")}>Mark reviewed</button> : null}
              {resolvedLifecycleState !== "RESOLVED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("RESOLVED")}>Resolve</button> : null}
              {resolvedLifecycleState !== "DISMISSED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("DISMISSED")}>Dismiss</button> : null}
              {resolvedLifecycleState !== "OPEN" ? <button className="text-action" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("OPEN")}>Reopen</button> : null}
            </>
          ) : null}
        </div>
        <span className="text-xs opacity-70">
          {scenarioMode
            ? "Synthetic scenario only · no merchant workflow state is written."
            : lifecyclePending
              ? "Saving workflow state…"
              : "Workflow state is saved to this store and shared across sessions."}
        </span>
      </div>
    </article>
  );
}

function sourceFor(recommendation: IntelligenceRecommendation) {
  if (recommendation.attributionPrecision === "META_PROVIDER") return "META" as const;
  if (recommendation.attributionPrecision === "EXACT_PRODUCT") return "MAPPED" as const;
  return "STRIDE" as const;
}

function decisionTone(action: DecisionAction | "INVESTIGATE") {
  if (action === "SCALE") return "good" as const;
  if (action === "PAUSE" || action === "REDUCE") return "danger" as const;
  if (action === "HOLD") return "warn" as const;
  if (action === "TEST") return "info" as const;
  return "neutral" as const;
}

function EvidenceRows({ evidence }: { evidence: Record<string, unknown> }) {
  const rows = Object.entries(evidence).slice(0, 18);
  if (!rows.length) return <p className="mt-2 text-sm opacity-70">No additional evidence fields were returned.</p>;
  return (
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {rows.map(([key, value]) => <div key={key}><dt className="text-xs uppercase opacity-60">{humanizeEvidenceKey(key)}</dt><dd className="text-sm font-medium">{displayValue(value)}</dd></div>)}
    </dl>
  );
}

const evidenceTokenLabels: Record<string, string> = {
  cogs: "COGS",
  cpa: "CPA",
  cpm: "CPM",
  ctr: "CTR",
  id: "ID",
  ids: "IDs",
  meta: "Meta",
  roas: "ROAS",
  shopify: "Shopify",
  sku: "SKU",
  url: "URL",
  urls: "URLs",
};

function humanizeEvidenceKey(key: string) {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .split(" ")
    .filter(Boolean);

  return words
    .map((word, index) => {
      const knownLabel = evidenceTokenLabels[word];
      if (knownLabel) return knownLabel;
      return index === 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word;
    })
    .join(" ");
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

import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationKind, severityTone } from "../intelligence.selectors";
import type { DecisionAction, IntelligenceRecommendation } from "../intelligence.types";
import { recommendationHref } from "../intelligence.navigation";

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
  const decisionAction = recommendation.decisionAction ?? "INVESTIGATE";
  const decisionMessage = recommendation.decisionMessage ?? recommendation.suggestedAction;
  const decisionConfidence = recommendation.decisionConfidence ?? recommendation.evidenceQuality;
  const entityLabel = recommendation.entityName
    ? `${titleCase(recommendation.entityType)}: ${recommendation.entityName}`
    : titleCase(recommendation.entityType);

  return (
    <article className="v1-recommendation-example" data-lifecycle-state={resolvedLifecycleState}>
      <div className="v1-recommendation-example-head">
        <div>
          <StatusBadge status={decisionAction} tone={decisionTone(decisionAction)} />
          <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
          {!scenarioMode && resolvedLifecycleState !== "OPEN" ? <StatusBadge status={resolvedLifecycleState} tone="info" /> : null}
          <span>{kind} · {titleCase(recommendation.category)}</span>
          <strong>{recommendation.title}</strong>
          <small className="v1-recommendation-entity">{entityLabel}</small>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="v1-recommendation-example-grid v1-recommendation-example-grid-merchant">
        <section><span>What happened</span><p>{recommendation.summary}</p></section>
        <section><span>What to do</span><p>{decisionMessage}</p></section>
        <section><span>Confidence</span><p><strong>{titleCase(decisionConfidence)} confidence</strong><small>{titleCase(recommendation.evidenceQuality)} evidence · {attributionLabel(recommendation.attributionPrecision)}</small></p></section>
      </div>

      {recommendation.limitations.length ? (
        <div className="v1-recommendation-limitations">
          <span>What to keep in mind</span>
          <ul>
            {recommendation.limitations.map((limitation) => <li key={limitation.code}>{limitation.message}</li>)}
          </ul>
        </div>
      ) : null}

      <details className="v1-merchant-evidence">
        <summary>Inspect supporting evidence</summary>
        <MerchantEvidence evidence={recommendation.evidence} />
      </details>

      <div className="v1-recommendation-example-actions">
        <div className="flex flex-wrap items-center gap-2">
          {entityHref ? <Link href={entityHref}>Inspect {recommendation.entityName ?? titleCase(recommendation.entityType)} →</Link> : null}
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

function MerchantEvidence({ evidence }: { evidence: Record<string, unknown> }) {
  const currency = typeof evidence.currency === "string" ? evidence.currency : null;
  const sections: Array<{ key: string; label: string; value: Record<string, unknown> }> = [];
  const facts: Array<[string, unknown]> = [];

  for (const [key, value] of Object.entries(evidence)) {
    if (key === "source" || key === "interpretation" || key.endsWith("Interpretation")) continue;
    if (isPlainRecord(value)) {
      sections.push({
        key,
        label: key === "current" ? "Current period" : key === "comparison" ? "Previous period" : key === "changes" ? "Change vs previous" : humanizeEvidenceKey(key),
        value,
      });
    } else if (key !== "currency") {
      facts.push([key, value]);
    }
  }

  return (
    <div className="v1-merchant-evidence-body">
      {facts.length ? (
        <div className="v1-merchant-evidence-facts">
          {facts.slice(0, 10).map(([key, value]) => (
            <EvidenceMetric key={key} metricKey={key} value={value} currency={currency} mode="value" />
          ))}
        </div>
      ) : null}
      {sections.slice(0, 5).map((section) => (
        <section className="v1-merchant-evidence-section" key={section.key}>
          <h4>{section.label}</h4>
          <div className="v1-merchant-evidence-facts">
            {Object.entries(section.value).slice(0, 12).map(([key, value]) => (
              <EvidenceMetric
                key={key}
                metricKey={key}
                value={value}
                currency={currency}
                mode={section.key === "changes" ? "change" : "value"}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function EvidenceMetric({
  metricKey,
  value,
  currency,
  mode,
}: {
  metricKey: string;
  value: unknown;
  currency: string | null;
  mode: "value" | "change";
}) {
  if (Array.isArray(value)) {
    return (
      <div className="v1-merchant-evidence-metric v1-merchant-evidence-wide">
        <span>{humanizeEvidenceKey(metricKey)}</span>
        <strong>{value.length ? value.map((item) => primitiveLabel(item)).join(", ") : "None"}</strong>
      </div>
    );
  }
  if (isPlainRecord(value)) {
    return (
      <div className="v1-merchant-evidence-metric v1-merchant-evidence-wide">
        <span>{humanizeEvidenceKey(metricKey)}</span>
        <strong>{Object.entries(value).map(([key, item]) => `${humanizeEvidenceKey(key)}: ${primitiveLabel(item)}`).join(" · ")}</strong>
      </div>
    );
  }
  return (
    <div className="v1-merchant-evidence-metric">
      <span>{humanizeEvidenceKey(metricKey)}</span>
      <strong>{formatEvidenceValue(metricKey, value, currency, mode)}</strong>
    </div>
  );
}

function formatEvidenceValue(key: string, value: unknown, currency: string | null, mode: "value" | "change") {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value !== "number") return primitiveLabel(value);
  if (!Number.isFinite(value)) return "Unavailable";

  const normalized = key.toLowerCase();
  if (mode === "change") {
    const percent = value * 100;
    return `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
  }
  if (normalized.includes("share") || normalized.includes("coverage") || normalized === "ctr" || normalized.includes("rate")) {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (normalized === "roas" || normalized.endsWith("roas")) return `${value.toFixed(2)}×`;
  if (currency && ["spend", "revenue", "value", "cpa", "cpc", "cpm", "contribution"].some((token) => normalized.includes(token))) {
    return formatMoney(value, currency);
  }
  if (normalized.includes("frequency") || normalized.includes("dayscover") || normalized.includes("unitsperday")) return value.toFixed(2);
  return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
}

function attributionLabel(value: IntelligenceRecommendation["attributionPrecision"]) {
  if (value === "META_PROVIDER") return "Meta-attributed";
  if (value === "SHOPIFY_COMMERCE") return "Shopify commerce";
  if (value === "FIRST_PARTY_OBSERVED") return "First-party observed";
  if (value === "EXACT_PRODUCT") return "Exact product mapping";
  if (value === "SHARED_MULTI_PRODUCT") return "Shared multi-product evidence";
  if (value === "COLLECTION") return "Collection evidence";
  return titleCase(value);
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

const evidenceTokenLabels: Record<string, string> = {
  cogs: "COGS", cpa: "CPA", cpm: "CPM", ctr: "CTR", id: "ID", ids: "IDs",
  meta: "Meta", roas: "ROAS", shopify: "Shopify", sku: "SKU", url: "URL", urls: "URLs",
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
  return words.map((word, index) => evidenceTokenLabels[word] ?? (index === 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word)).join(" ");
}

function primitiveLabel(value: unknown): string {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
  if (typeof value === "string") return titleCase(value);
  return "Available";
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

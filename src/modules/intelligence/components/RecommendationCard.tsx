import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationEntityLabel, recommendationHref } from "../intelligence.navigation";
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
  const entityLabel = recommendationEntityLabel(recommendation);
  const resolvedLifecycleState = lifecycleState ?? recommendation.lifecycleState ?? "OPEN";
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
          <div className="v1-decision-entity">
            <span>{titleCase(recommendation.entityType)}</span>
            {entityHref ? <Link href={entityHref}>{entityLabel}</Link> : <b>{entityLabel}</b>}
          </div>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="v1-recommendation-example-grid">
        <section><span>What happened</span><p>{recommendation.summary}</p></section>
        <section><span>What to do</span><p>{decisionMessage}</p></section>
        <section><span>Confidence</span><p><strong>{titleCase(decisionConfidence)} confidence</strong><br />{titleCase(recommendation.evidenceQuality)} evidence · {humanAttribution(recommendation.attributionPrecision)}</p></section>
      </div>

      {recommendation.limitations.length ? (
        <div className="v1-decision-limitations">
          <strong>Keep in mind</strong>
          <ul>
            {recommendation.limitations.map((limitation) => <li key={limitation.code}>{limitation.message}</li>)}
          </ul>
        </div>
      ) : null}

      <details className="v1-decision-evidence">
        <summary>View supporting evidence</summary>
        <EvidencePanel evidence={recommendation.evidence} />
      </details>

      <div className="v1-recommendation-example-actions">
        <div className="flex flex-wrap items-center gap-2">
          {entityHref ? <Link href={entityHref}>Inspect {entityLabel} →</Link> : null}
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

function EvidencePanel({ evidence }: { evidence: Record<string, unknown> }) {
  const currency = typeof evidence.currency === "string" ? evidence.currency : null;
  const groups = Object.entries(evidence).filter(([key]) => !["source", "currency", "interpretation", "inventoryInterpretation"].includes(key));
  if (!groups.length) return <p className="v1-evidence-empty">No additional evidence is available.</p>;

  return (
    <div className="v1-evidence-friendly">
      {typeof evidence.source === "string" ? <div className="v1-evidence-source"><span>Evidence source</span><strong>{humanSource(evidence.source)}</strong></div> : null}
      {groups.map(([key, value]) => (
        <EvidenceGroup key={key} label={humanizeEvidenceKey(key)} value={value} currency={currency} path={key} />
      ))}
    </div>
  );
}

function EvidenceGroup({ label, value, currency, path }: { label: string; value: unknown; currency: string | null; path: string }) {
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    return (
      <section className="v1-evidence-group">
        <h4>{friendlyGroupTitle(label)}</h4>
        <div className="v1-evidence-metric-grid">
          {entries.map(([key, nested]) => (
            isPlainObject(nested) || Array.isArray(nested)
              ? <EvidenceGroup key={key} label={humanizeEvidenceKey(key)} value={nested} currency={currency} path={`${path}.${key}`} />
              : <EvidenceMetric key={key} label={humanizeEvidenceKey(key)} value={nested} currency={currency} metricKey={key} change={path.toLowerCase().includes("change")} />
          ))}
        </div>
      </section>
    );
  }

  if (Array.isArray(value)) {
    return (
      <section className="v1-evidence-group">
        <h4>{label}</h4>
        <div className="v1-evidence-list-friendly">
          {value.map((item, index) => isPlainObject(item)
            ? <div className="v1-evidence-object" key={index}>{Object.entries(item).map(([key, nested]) => <EvidenceMetric key={key} label={humanizeEvidenceKey(key)} value={nested} currency={currency} metricKey={key} />)}</div>
            : <span key={index}>{formatEvidenceValue(path, item, currency)}</span>)}
        </div>
      </section>
    );
  }

  return <EvidenceMetric label={label} value={value} currency={currency} metricKey={path} />;
}

function EvidenceMetric({ label, value, currency, metricKey, change = false }: { label: string; value: unknown; currency: string | null; metricKey: string; change?: boolean }) {
  return <div className="v1-evidence-metric"><span>{label}</span><strong>{formatEvidenceValue(metricKey, value, currency, change)}</strong></div>;
}

function formatEvidenceValue(key: string, value: unknown, currency: string | null, change = false): string {
  if (value === null || value === undefined) return "Not available";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return humanSource(value);
  if (typeof value !== "number" || !Number.isFinite(value)) return String(value);

  const token = key.toLowerCase();
  if (token.includes("roas")) return `${value.toFixed(2)}×`;
  if (token.includes("day")) return `${value.toFixed(value >= 10 ? 0 : 1)} days`;
  if (token.includes("frequency")) return value.toFixed(2);
  if (token.includes("rate") || token.includes("share") || token.includes("coverage") || token === "ctr" || token.includes("confidence") || change) {
    const points = value * 100;
    return `${points > 0 && change ? "+" : ""}${points.toFixed(1)}%`;
  }
  if (currency && ["spend", "revenue", "value", "cpa", "cpc", "cpm", "contribution", "refund", "discount"].some((part) => token.includes(part))) {
    return formatMoney(value, currency);
  }
  return Number.isInteger(value) ? formatNumber(value) : value.toFixed(2);
}

function friendlyGroupTitle(label: string) {
  const lower = label.toLowerCase();
  if (lower === "current") return "Current period";
  if (lower === "comparison") return "Previous period";
  if (lower === "changes") return "Change vs previous";
  return label;
}

function humanSource(value: string) {
  const normalized = value.replace(/_/g, " ").trim();
  if (!normalized) return "Not available";
  if (/^https?:\/\//i.test(value)) return value;
  return normalized.toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());
}

function humanAttribution(value: string) {
  if (value === "META_PROVIDER") return "Meta provider data";
  if (value === "EXACT_PRODUCT") return "Mapped product evidence";
  if (value === "SHOPIFY_COMMERCE") return "Shopify commerce data";
  if (value === "FIRST_PARTY_OBSERVED") return "Stride first-party behavior";
  if (value === "COLLECTION") return "Collection-level evidence";
  if (value === "SHARED_MULTI_PRODUCT") return "Shared multi-product evidence";
  return titleCase(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const evidenceTokenLabels: Record<string, string> = {
  cogs: "COGS", cpa: "CPA", cpm: "CPM", ctr: "CTR", cpc: "CPC", id: "ID", ids: "IDs",
  meta: "Meta", roas: "ROAS", shopify: "Shopify", sku: "SKU", url: "URL", urls: "URLs",
};

function humanizeEvidenceKey(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word, index) => evidenceTokenLabels[word] ?? (index === 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word))
    .join(" ");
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

import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber, titleCase } from "@/shared/lib/format";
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
    <article className="v1-recommendation-example overflow-hidden" data-lifecycle-state={resolvedLifecycleState}>
      <div className="v1-recommendation-example-head">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={decisionAction} tone={decisionTone(decisionAction)} />
            <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
            {!scenarioMode && resolvedLifecycleState !== "OPEN" ? <StatusBadge status={resolvedLifecycleState} tone="info" /> : null}
          </div>
          <span className="mt-2 block">{kind} · {titleCase(recommendation.category)}</span>
          <strong className="mt-1 block break-words text-lg">{recommendation.title}</strong>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm opacity-75">
            <span>{titleCase(recommendation.entityType)}:</span>
            {entityHref ? <Link className="font-semibold underline-offset-2 hover:underline" href={entityHref}>{entityLabel}</Link> : <b>{entityLabel}</b>}
          </div>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="grid grid-cols-1 border-t border-[var(--ws-border)] lg:grid-cols-3">
        <DecisionSection label="What happened" text={recommendation.summary} />
        <DecisionSection label="What to do" text={decisionMessage} />
        <section className="min-w-0 border-t border-[var(--ws-border)] p-5 lg:border-l lg:border-t-0">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">Evidence quality</span>
          <p className="mt-2 break-words text-sm leading-6">
            <strong>{titleCase(decisionConfidence)} evidence</strong>
            <span className="opacity-70"> · {humanAttribution(recommendation.attributionPrecision)}</span>
          </p>
        </section>
      </div>

      {recommendation.limitations.length ? (
        <div className="border-t border-[var(--ws-border)] px-5 py-4">
          <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Things to keep in mind</span>
          <ul className="mt-2 grid gap-2 text-sm">
            {recommendation.limitations.map((limitation) => (
              <li className="leading-6" key={limitation.code}>
                <strong>{humanizeEvidenceKey(limitation.code)}:</strong> {limitation.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <details className="mx-5 mb-4 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-surface-soft)]/40 p-4">
        <summary className="cursor-pointer text-sm font-semibold">Why Stride is showing this</summary>
        <MerchantEvidence evidence={recommendation.evidence} />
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

function DecisionSection({ label, text }: { label: string; text: string }) {
  return (
    <section className="min-w-0 border-t border-[var(--ws-border)] p-5 first:border-t-0 lg:border-t-0 lg:[&:not(:first-child)]:border-l">
      <span className="text-xs font-semibold uppercase tracking-[0.08em] opacity-60">{label}</span>
      <p className="mt-2 break-words text-sm leading-6">{text}</p>
    </section>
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

function MerchantEvidence({ evidence }: { evidence: Record<string, unknown> }) {
  const groups = evidenceGroups(evidence);
  if (!groups.length) return <p className="mt-3 text-sm opacity-70">No additional evidence was returned for this finding.</p>;

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      {groups.map((group) => (
        <section className="min-w-0 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-surface)] p-4" key={group.label}>
          <h4 className="text-sm font-semibold">{group.label}</h4>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {group.rows.map((row) => (
              <div className="min-w-0" key={row.label}>
                <dt className="text-xs opacity-60">{row.label}</dt>
                <dd className="mt-1 break-words text-sm font-semibold tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

type EvidenceGroup = { label: string; rows: Array<{ label: string; value: string }> };

function evidenceGroups(evidence: Record<string, unknown>): EvidenceGroup[] {
  const groups: EvidenceGroup[] = [];
  const topRows: Array<{ label: string; value: string }> = [];

  for (const [key, value] of Object.entries(evidence)) {
    if (["source", "interpretation", "inventoryInterpretation"].includes(key)) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const rows = Object.entries(value as Record<string, unknown>)
        .filter(([childKey]) => !["source", "interpretation"].includes(childKey))
        .slice(0, 12)
        .map(([childKey, childValue]) => ({
          label: humanizeEvidenceKey(childKey),
          value: displayEvidenceValue(childKey, childValue),
        }));
      if (rows.length) groups.push({ label: humanizeEvidenceKey(key), rows });
      continue;
    }
    topRows.push({ label: humanizeEvidenceKey(key), value: displayEvidenceValue(key, value) });
  }

  if (topRows.length) groups.unshift({ label: "Key evidence", rows: topRows.slice(0, 12) });
  return groups.slice(0, 5);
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

  return words.map((word, index) => {
    const knownLabel = evidenceTokenLabels[word];
    if (knownLabel) return knownLabel;
    return index === 0 ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word;
  }).join(" ");
}

function displayEvidenceValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return "Not available";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    const lowered = key.toLowerCase();
    if (lowered.includes("rate") || lowered.includes("share") || lowered.includes("coverage") || lowered.includes("confidence")) {
      const percent = Math.abs(value) <= 1 ? value * 100 : value;
      return `${percent.toFixed(1)}%`;
    }
    if (lowered.includes("ctr")) return `${(value * 100).toFixed(2)}%`;
    if (lowered.includes("roas")) return `${value.toFixed(2)}×`;
    if (lowered.includes("frequency")) return value.toFixed(2);
    return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  }
  if (typeof value === "string") return titleCase(value);
  if (Array.isArray(value)) return value.length ? value.map((item) => displayEvidenceValue(key, item)).join(", ") : "None";
  return "See linked entity for details";
}

function humanAttribution(value: IntelligenceRecommendation["attributionPrecision"]) {
  if (value === "META_PROVIDER") return "Meta provider attribution";
  if (value === "EXACT_PRODUCT") return "Exact product mapping";
  if (value === "SHOPIFY_COMMERCE") return "Shopify commerce truth";
  if (value === "FIRST_PARTY_OBSERVED") return "Stride first-party storefront evidence";
  if (value === "COLLECTION") return "Collection-level evidence";
  if (value === "SHARED_MULTI_PRODUCT") return "Shared multi-product evidence";
  return titleCase(value);
}

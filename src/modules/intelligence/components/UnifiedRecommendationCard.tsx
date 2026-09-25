import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/intelligence/intelligence.types";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationEntityLabel, recommendationHref, type RecommendationNavigationScope } from "../intelligence.navigation";
import { severityTone } from "../intelligence.selectors";
import type { IntelligenceRecommendation } from "../intelligence.types";

export function UnifiedRecommendationCard({
  recommendation,
  lifecycleState,
  lifecyclePending = false,
  navigationScope,
  onLifecycleChange,
}: {
  recommendation: IntelligenceRecommendation;
  lifecycleState?: RecommendationLifecycleState;
  lifecyclePending?: boolean;
  navigationScope?: RecommendationNavigationScope;
  onLifecycleChange?: (next: RecommendationLifecycleState) => void | Promise<void>;
}) {
  const href = recommendationHref(recommendation, navigationScope);
  const entityLabel = recommendationEntityLabel(recommendation);
  const provider = providerFromEvidence(recommendation.evidence);
  const current = record(recommendation.evidence.current);
  const comparison = record(recommendation.evidence.comparison);
  const signal = record(recommendation.evidence.signal);
  const currency = stringValue(recommendation.evidence.currency);
  const resolvedLifecycleState = lifecycleState ?? recommendation.lifecycleState ?? "OPEN";

  return (
    <article className="v1-recommendation-example" data-lifecycle-state={resolvedLifecycleState}>
      <div className="v1-recommendation-example-head">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={recommendation.decisionAction} tone={decisionTone(recommendation.decisionAction)} />
            <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
            <StatusBadge status={`CONFIDENCE_${recommendation.decisionConfidence}`} tone={confidenceTone(recommendation.decisionConfidence)} />
          </div>
          <span>{titleCase(recommendation.category)}</span>
          <strong>{recommendation.title}</strong>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm opacity-70">
            <span>{titleCase(recommendation.entityType)}:</span>
            {href ? <Link className="font-semibold underline-offset-2 hover:underline" href={href}>{entityLabel}</Link> : <b>{entityLabel}</b>}
            {provider ? <><span aria-hidden="true">·</span><span>{providerLabel(provider)}</span></> : null}
          </div>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="v1-recommendation-example-grid">
        <section><span>Conclusion</span><p>{recommendation.summary}</p></section>
        <section><span>Suggested action</span><p>{recommendation.decisionMessage || recommendation.suggestedAction}</p></section>
      </div>

      <details className="mx-5 mb-4 overflow-hidden rounded-xl border border-[var(--ws-border)]">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Why Stride flagged this</summary>
        <div className="grid gap-3 border-t border-[var(--ws-border)] p-4 lg:grid-cols-2">
          <EvidenceBlock title="Current evidence" evidence={current} currency={currency} />
          <EvidenceBlock title="Comparison evidence" evidence={comparison} currency={currency} />
          {signal && Object.keys(signal).length ? <EvidenceBlock title="Deterministic signal" evidence={signal} currency={currency} /> : null}
        </div>
      </details>

      <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--ws-border)] px-3 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide opacity-55">Evidence quality</span>
          <strong className="mt-1 block">{recommendation.evidenceQuality}</strong>
          <small className="mt-1 block opacity-65">Deterministic rubric, not a probability.</small>
        </div>
        <div className="rounded-xl border border-[var(--ws-border)] px-3 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide opacity-55">Lifecycle</span>
          <strong className="mt-1 block">{titleCase(resolvedLifecycleState)}</strong>
          <small className="mt-1 block opacity-65">Updated {recommendation.lifecycleUpdatedAt ? formatDate(recommendation.lifecycleUpdatedAt) : "with this evaluation"}.</small>
        </div>
      </div>

      {recommendation.limitations.length ? (
        <div className="px-5 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wide">Limitations</span>
          <ul className="mt-2 grid gap-1 text-sm">
            {recommendation.limitations.map((item) => <li key={`${item.code}:${item.message}`}><strong>{titleCase(item.code)}:</strong> {item.message}</li>)}
          </ul>
        </div>
      ) : null}

      <div className="v1-recommendation-example-actions">
        <div className="flex flex-wrap items-center gap-2">
          {href ? <Link href={href}>Inspect {entityLabel} →</Link> : null}
          {onLifecycleChange ? (
            <>
              {resolvedLifecycleState === "OPEN" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("REVIEWED")}>Mark reviewed</button> : null}
              {resolvedLifecycleState !== "RESOLVED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("RESOLVED")}>Resolve</button> : null}
              {resolvedLifecycleState !== "DISMISSED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("DISMISSED")}>Dismiss</button> : null}
              {resolvedLifecycleState !== "OPEN" ? <button className="text-action" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("OPEN")}>Reopen</button> : null}
            </>
          ) : null}
          <Link href="/app/settings/data-quality">Review data quality →</Link>
        </div>
        <span className="text-xs opacity-70">{lifecyclePending ? "Saving workflow state…" : "Workflow state is saved to this store and shared across sessions."}</span>
      </div>
    </article>
  );
}

function EvidenceBlock({ title, evidence, currency }: { title: string; evidence: Record<string, unknown> | null; currency: string | null }) {
  if (!evidence || !Object.keys(evidence).length) {
    return <div className="rounded-xl border border-[var(--ws-border)] px-3 py-3"><span className="text-xs font-semibold uppercase tracking-wide opacity-55">{title}</span><p className="mt-2 text-sm opacity-65">No comparable evidence was returned for this finding.</p></div>;
  }

  const preferred = [
    "spend",
    "impressions",
    "clicks",
    "ctr",
    "cpc",
    "cpm",
    "providerConversions",
    "providerConversionValue",
    "providerRoas",
    "mappedPaidSpend",
    "contributionAfterAds",
  ];
  const ordered = [
    ...preferred.filter((key) => key in evidence).map((key) => [key, evidence[key]] as const),
    ...Object.entries(evidence).filter(([key]) => !preferred.includes(key)),
  ].slice(0, 12);

  return (
    <div className="rounded-xl border border-[var(--ws-border)] px-3 py-3">
      <span className="text-xs font-semibold uppercase tracking-wide opacity-55">{title}</span>
      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
        {ordered.map(([key, value]) => (
          <div key={key}>
            <dt className="text-xs opacity-55">{evidenceLabel(key)}</dt>
            <dd className="text-sm font-semibold">{evidenceValue(key, value, currency)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function evidenceLabel(key: string) {
  const labels: Record<string, string> = {
    netProductRevenue: "Net Product Revenue",
    providerRoas: "Provider ROAS",
    providerConversions: "Provider conversions",
    providerConversionValue: "Provider-attributed value",
    mappedPaidSpend: "Exact mapped paid spend",
    contributionAfterAds: "Contribution after ads",
    ctr: "CTR",
    cpc: "CPC",
    cpm: "CPM",
  };
  return labels[key] ?? titleCase(key);
}

function evidenceValue(key: string, value: unknown, currency: string | null): string {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") {
    const lower = key.toLowerCase();
    if (lower === "ctr" || lower.includes("rate") || lower.includes("share") || lower.includes("coverage") || lower.includes("confidence")) return `${formatNumber(Number((value * 100).toFixed(1)))}%`;
    if (lower.includes("roas")) return `${formatNumber(Number(value.toFixed(2)))}×`;
    if (["spend", "value", "revenue", "contribution", "cpc", "cpm"].some((token) => lower.includes(token))) return currency ? formatMoney(value, currency) : `${formatNumber(Number(value.toFixed(2)))} · currency unavailable`;
    return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  }
  if (typeof value === "string") return /^[A-Z0-9_ -]+$/.test(value) ? titleCase(value) : value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.map((entry) => primitive(entry)).join(", ") : "None";
  if (typeof value === "object") return Object.entries(value as Record<string, unknown>).slice(0, 4).map(([nestedKey, nestedValue]) => `${evidenceLabel(nestedKey)}: ${primitive(nestedValue)}`).join(" · ");
  return String(value);
}

function primitive(value: unknown) {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.length ? `${value.length} items` : "None";
  return "Available";
}

function sourceFor(recommendation: IntelligenceRecommendation) {
  if (recommendation.attributionPrecision === "META_PROVIDER") return "META" as const;
  if (recommendation.attributionPrecision === "PROVIDER_REPORTED") return "PROVIDER" as const;
  if (recommendation.attributionPrecision === "EXACT_PRODUCT") return "MAPPED" as const;
  if (recommendation.attributionPrecision === "SHOPIFY_COMMERCE") return "SHOPIFY" as const;
  return "STRIDE" as const;
}

function providerFromEvidence(evidence: Record<string, unknown>) {
  const value = evidence.provider;
  return value === "META" || value === "TIKTOK" || value === "GOOGLE_ADS" ? value : null;
}

function providerLabel(provider: "META" | "TIKTOK" | "GOOGLE_ADS") {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function decisionTone(action: string) {
  if (action === "SCALE") return "good" as const;
  if (action === "PAUSE" || action === "REDUCE") return "danger" as const;
  if (action === "HOLD") return "warn" as const;
  if (action === "TEST") return "info" as const;
  return "neutral" as const;
}

function confidenceTone(confidence: string) {
  if (confidence === "HIGH") return "good" as const;
  if (confidence === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

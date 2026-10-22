"use client";

import { useDemoData } from "@/modules/demo/DemoDataContext";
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
  const { mode } = useDemoData();
  if (mode === "demo") onLifecycleChange = undefined;
  const href = recommendationHref(recommendation, navigationScope);
  const entityLabel = recommendationEntityLabel(recommendation);
  const provider = providerFromEvidence(recommendation.evidence);
  const direct = directMerchantEvidence(recommendation.evidence);
  const current = merchantEvidence(record(recommendation.evidence.current)) ?? direct;
  const comparison = merchantEvidence(record(recommendation.evidence.comparison));
  const signal = merchantEvidence(record(recommendation.evidence.signal));
  const currency = stringValue(recommendation.evidence.currency);
  const resolvedLifecycleState = lifecycleState ?? recommendation.lifecycleState ?? "OPEN";
  const hasWrappedCurrent = Boolean(record(recommendation.evidence.current));

  return (
    <article
      className="stride-decision-card"
      data-lifecycle-state={resolvedLifecycleState}
      data-severity={recommendation.severity}
      data-action={recommendation.decisionAction}
    >
      <div className="stride-decision-rail" aria-hidden="true" />
      <div className="stride-decision-content">
        <header className="stride-decision-head">
          <div className="stride-decision-leading">
            <span className="stride-decision-action-mark" aria-hidden="true">{actionGlyph(recommendation.decisionAction)}</span>
            <div className="stride-decision-title-block">
              <div className="stride-decision-kicker">
                <span>{titleCase(recommendation.category)}</span>
                <span aria-hidden="true">·</span>
                <span>{titleCase(recommendation.entityType)}</span>
                {provider ? <><span aria-hidden="true">·</span><span>{providerLabel(provider)}</span></> : null}
              </div>
              <h2>{recommendation.title}</h2>
              <div className="stride-decision-entity">
                <span>{titleCase(recommendation.entityType)}</span>
                {href ? <Link href={href}>{entityLabel}</Link> : <strong>{entityLabel}</strong>}
              </div>
            </div>
          </div>

          <div className="stride-decision-badges">
            <StatusBadge status={recommendation.decisionAction} tone={decisionTone(recommendation.decisionAction)} />
            <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
            <SourceBadge source={sourceFor(recommendation)} />
          </div>
        </header>

        <div className="stride-decision-body">
          <section className="stride-decision-finding">
            <span>What Metrico found</span>
            <p>{recommendation.summary}</p>
          </section>
          <section className="stride-decision-callout">
            <span>Recommended next move</span>
            <strong>{recommendation.decisionMessage || recommendation.suggestedAction}</strong>
          </section>
        </div>

        <div className="stride-decision-meta">
          <div>
            <span>Observed</span>
            <strong>{formatShortDate(recommendation.observationStart)} → {formatShortDate(recommendation.observationEnd)}</strong>
          </div>
          <div>
            <span>Compared with</span>
            <strong>{recommendation.comparisonStart && recommendation.comparisonEnd
              ? `${formatShortDate(recommendation.comparisonStart)} → ${formatShortDate(recommendation.comparisonEnd)}`
              : "No comparison period"}</strong>
          </div>
          <div>
            <span>Workflow</span>
            <strong>{titleCase(resolvedLifecycleState)}</strong>
          </div>
        </div>

        <details className="stride-decision-evidence">
          <summary>
            <span>Values behind this finding</span>
            <small>Observed values, comparison data, thresholds and availability</small>
          </summary>
          <div className="stride-decision-evidence-grid">
            <EvidenceBlock title={hasWrappedCurrent ? "Current period" : "Current evidence"} evidence={current} currency={currency} />
            {comparison ? <EvidenceBlock title="Comparison period" evidence={comparison} currency={currency} /> : null}
            {signal && Object.keys(signal).length ? <EvidenceBlock title="Thresholds and signals" evidence={signal} currency={currency} /> : null}
          </div>
          {recommendation.limitations.length ? (
            <div className="stride-decision-limitations">
              <span>Unavailable or limited data</span>
              <ul>
                {recommendation.limitations.map((item) => <li key={`${item.code}:${item.message}`}><strong>{titleCase(item.code)}:</strong> {item.message}</li>)}
              </ul>
            </div>
          ) : null}
        </details>

        <footer className="stride-decision-actions">
          <div>
            {href ? <Link className="decision-entity-link" href={href}>Inspect {entityLabel} →</Link> : null}
            {onLifecycleChange ? (
              <>
                {resolvedLifecycleState === "OPEN" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("REVIEWED")}>Mark reviewed</button> : null}
                {resolvedLifecycleState !== "RESOLVED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("RESOLVED")}>Resolve</button> : null}
                {resolvedLifecycleState !== "DISMISSED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("DISMISSED")}>Dismiss</button> : null}
                {resolvedLifecycleState !== "OPEN" ? <button className="text-action" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("OPEN")}>Reopen</button> : null}
              </>
            ) : null}
          </div>
          <Link className="stride-decision-data-link" href="/app/settings/data-quality">Data availability →</Link>
        </footer>

        {lifecyclePending ? <div className="stride-decision-saving">Saving workflow state…</div> : null}
      </div>
    </article>
  );
}

function EvidenceBlock({ title, evidence, currency }: { title: string; evidence: Record<string, unknown> | null; currency: string | null }) {
  if (!evidence || !Object.keys(evidence).length) {
    return <div className="stride-decision-evidence-block"><span>{title}</span><p>Unavailable for this finding.</p></div>;
  }

  const preferred = ["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "providerConversions", "providerConversionValue", "providerRoas", "mappedPaidSpend", "contributionAfterAds", "inventory", "commerce", "storefront", "byProvider"];
  const ordered = [
    ...preferred.filter((key) => key in evidence && !isMerchantHiddenScoreKey(key)).map((key) => [key, evidence[key]] as const),
    ...Object.entries(evidence).filter(([key]) => !preferred.includes(key) && !isMerchantHiddenScoreKey(key)),
  ].slice(0, 12);

  return (
    <div className="stride-decision-evidence-block">
      <span>{title}</span>
      <dl>
        {ordered.map(([key, value]) => <div key={key}><dt>{evidenceLabel(key)}</dt><dd>{evidenceValue(key, value, currency)}</dd></div>)}
      </dl>
    </div>
  );
}

function actionGlyph(action: string) {
  if (action === "SCALE") return "↗";
  if (action === "PAUSE") return "Ⅱ";
  if (action === "REDUCE") return "↘";
  if (action === "TEST") return "◇";
  if (action === "HOLD") return "—";
  return "•";
}

function isMerchantHiddenScoreKey(key: string) {
  const normalized = key.replace(/[_\s-]+/g, "").toLowerCase();
  return normalized.includes("confidence") || normalized.includes("evidencequality") || normalized.includes("qualityscore");
}

function merchantEvidence(value: Record<string, unknown> | null) {
  if (!value) return null;
  const entries = Object.entries(value).filter(([key]) => !isMerchantHiddenScoreKey(key));
  return entries.length ? Object.fromEntries(entries) : null;
}

function directMerchantEvidence(value: Record<string, unknown>) {
  const metadata = new Set(["current", "comparison", "signal", "provider", "accountId", "currency"]);
  const entries = Object.entries(value).filter(([key]) => !metadata.has(key) && !isMerchantHiddenScoreKey(key));
  return entries.length ? Object.fromEntries(entries) : null;
}

function evidenceLabel(key: string) {
  const labels: Record<string, string> = {
    netProductRevenue: "Net product revenue",
    providerRoas: "Provider ROAS",
    providerConversions: "Provider conversions",
    providerConversionValue: "Provider-attributed value",
    mappedPaidSpend: "Exact mapped paid spend",
    contributionAfterAds: "Contribution after ads",
    ctr: "CTR",
    cpc: "CPC",
    cpm: "CPM",
    byProvider: "Provider evidence",
    inventory: "Inventory",
    commerce: "Shopify commerce",
    storefront: "Storefront",
  };
  return labels[key] ?? titleCase(key);
}

function evidenceValue(key: string, value: unknown, currency: string | null): string {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") {
    const lower = key.toLowerCase();
    if (lower === "ctr" || lower.includes("rate") || lower.includes("share") || lower.includes("coverage")) return `${formatNumber(Number((value * 100).toFixed(1)))}%`;
    if (lower.includes("roas")) return `${formatNumber(Number(value.toFixed(2)))}×`;
    if (["spend", "value", "revenue", "contribution", "cpc", "cpm"].some((token) => lower.includes(token))) return currency ? formatMoney(value, currency) : `${formatNumber(Number(value.toFixed(2)))} · currency unavailable`;
    return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  }
  if (typeof value === "string") return /^[A-Z0-9_ -]+$/.test(value) ? titleCase(value) : value;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.map((entry) => primitive(entry)).join(", ") : "None";
  if (typeof value === "object") return Object.entries(value as Record<string, unknown>).filter(([nestedKey]) => !isMerchantHiddenScoreKey(nestedKey)).slice(0, 6).map(([nestedKey, nestedValue]) => `${evidenceLabel(nestedKey)}: ${primitive(nestedValue)}`).join(" · ");
  return String(value);
}

function primitive(value: unknown): string {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return /^[A-Z0-9_ -]+$/.test(value) ? titleCase(value) : value;
  if (Array.isArray(value)) return value.length ? `${value.length} items` : "None";
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([nestedKey]) => !isMerchantHiddenScoreKey(nestedKey))
      .slice(0, 4)
      .map(([nestedKey, nestedValue]) => `${evidenceLabel(nestedKey)}: ${primitive(nestedValue)}`)
      .join(" · ");
  }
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

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function formatShortDate(value: string) {
  const calendarDate = value.slice(0, 10);
  const [year, month, day] = calendarDate.split("-");
  const monthIndex = Number(month) - 1;
  const dayNumber = Number(day);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!year || !month || !day || monthIndex < 0 || monthIndex > 11 || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 31) return value;
  return `${months[monthIndex]} ${dayNumber}, ${year}`;
}
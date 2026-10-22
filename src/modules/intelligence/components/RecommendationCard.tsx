"use client";

import { useDemoData } from "@/modules/demo/DemoDataContext";
import Link from "next/link";
import type { RecommendationLifecycleState } from "@/modules/recommendations/recommendation-lifecycle";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { recommendationEntityLabel, recommendationHref } from "../intelligence.navigation";
import { recommendationKind, severityTone } from "../intelligence.selectors";
import type { DecisionAction, IntelligenceRecommendation } from "../intelligence.types";

const MERCHANT_HIDDEN_SCORE_KEYS = {
  has(key: string) {
    const normalized = key.replace(/[_\s-]+/g, "").toLowerCase();
    return normalized.includes("confidence") || normalized.includes("evidencequality") || normalized.includes("qualityscore");
  },
};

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
  const { mode } = useDemoData();
  const readOnly = mode === "demo";
  const kind = recommendationKind(recommendation);
  const entityHref = scenarioMode ? null : recommendationHref(recommendation);
  const entityLabel = recommendationEntityLabel(recommendation);
  const resolvedLifecycleState = lifecycleState ?? recommendation.lifecycleState ?? "OPEN";
  const decisionAction = recommendation.decisionAction ?? "INVESTIGATE";
  const decisionMessage = recommendation.decisionMessage ?? recommendation.suggestedAction;

  return (
    <article className="v1-recommendation-example" data-lifecycle-state={resolvedLifecycleState}>
      <div className="v1-recommendation-example-head">
        <div>
          <StatusBadge status={decisionAction} tone={decisionTone(decisionAction)} />
          <StatusBadge status={recommendation.severity} tone={severityTone(recommendation.severity)} />
          {!scenarioMode && resolvedLifecycleState !== "OPEN" ? <StatusBadge status={resolvedLifecycleState} tone="info" /> : null}
          <span>{kind} · {titleCase(recommendation.category)}</span>
          <strong>{recommendation.title}</strong>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm opacity-70">
            <span>{titleCase(recommendation.entityType)}:</span>
            {entityHref ? <Link className="font-semibold underline-offset-2 hover:underline" href={entityHref}>{entityLabel}</Link> : <b>{entityLabel}</b>}
          </div>
        </div>
        <SourceBadge source={sourceFor(recommendation)} />
      </div>

      <div className="v1-recommendation-example-grid">
        <section><span>What happened</span><p>{recommendation.summary}</p></section>
        <section><span>What to do</span><p>{decisionMessage}</p></section>
      </div>

      {recommendation.limitations.length ? (
        <div className="px-5 pb-4">
          <span className="text-xs font-semibold uppercase tracking-wide">Data notes</span>
          <ul className="mt-2 grid gap-1 text-sm">
            {recommendation.limitations.map((limitation) => <li key={limitation.code}><strong>{humanizeEvidenceKey(limitation.code)}:</strong> {limitation.message}</li>)}
          </ul>
        </div>
      ) : null}

      <details className="mx-5 mb-4 overflow-hidden rounded-xl border border-[var(--ws-border)]">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Why Metrico flagged this</summary>
        <EvidencePanel recommendation={recommendation} />
      </details>

      <div className="v1-recommendation-example-actions">
        <div className="flex flex-wrap items-center gap-2">
          {entityHref ? <Link href={entityHref}>Inspect {entityLabel} →</Link> : null}
          {!scenarioMode && !readOnly && onLifecycleChange ? (
            <>
              {resolvedLifecycleState === "OPEN" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("REVIEWED")}>Mark reviewed</button> : null}
              {resolvedLifecycleState !== "RESOLVED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("RESOLVED")}>Resolve</button> : null}
              {resolvedLifecycleState !== "DISMISSED" ? <button className="secondary-button" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("DISMISSED")}>Dismiss</button> : null}
              {resolvedLifecycleState !== "OPEN" ? <button className="text-action" type="button" disabled={lifecyclePending} onClick={() => void onLifecycleChange("OPEN")}>Reopen</button> : null}
            </>
          ) : null}
        </div>
        <span className="text-xs opacity-70">
          {scenarioMode || readOnly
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

function EvidencePanel({ recommendation }: { recommendation: IntelligenceRecommendation }) {
  const evidence = recommendation.evidence;
  const current = asRecord(evidence.current);
  const comparison = asRecord(evidence.comparison);
  const changes = asRecord(evidence.changes);
  const currency = typeof evidence.currency === "string" && evidence.currency.trim() ? evidence.currency : null;

  if (current && comparison) {
    return (
      <ComparativeEvidence
        current={current}
        comparison={comparison}
        changes={changes ?? {}}
        currency={currency}
        spendShare={numberValue(evidence.spendShare)}
        source={typeof evidence.source === "string" ? evidence.source : null}
        observationStart={recommendation.observationStart}
        observationEnd={recommendation.observationEnd}
        comparisonStart={recommendation.comparisonStart}
        comparisonEnd={recommendation.comparisonEnd}
      />
    );
  }

  return (
    <div className="border-t border-[var(--ws-border)] p-4">
      <div className="mb-3">
        <span className="text-xs font-semibold uppercase tracking-wide opacity-55">Evidence translated</span>
        <p className="mt-1 text-sm opacity-75">Values are labeled with their units so you can scan the reason without decoding raw rule output.</p>
      </div>
      <EvidenceRows evidence={evidence} currency={currency} />
    </div>
  );
}

function ComparativeEvidence({
  current,
  comparison,
  changes,
  currency,
  spendShare,
  source,
  observationStart,
  observationEnd,
  comparisonStart,
  comparisonEnd,
}: {
  current: Record<string, unknown>;
  comparison: Record<string, unknown>;
  changes: Record<string, unknown>;
  currency: string | null;
  spendShare: number | null;
  source: string | null;
  observationStart: string;
  observationEnd: string;
  comparisonStart: string | null;
  comparisonEnd: string | null;
}) {
  const metricRows = [
    metricRow("spend", "Spend", "money", "How much was spent", current, comparison, changes),
    metricRow("roas", "ROAS", "ratio", "Meta-attributed revenue per $1 spent", current, comparison, changes),
    metricRow("cpa", "CPA", "money", "Cost per Meta-attributed purchase", current, comparison, changes),
    metricRow("ctr", "CTR", "percent", "Clicks as a share of impressions", current, comparison, changes),
    metricRow("cpm", "CPM", "money", "Cost per 1,000 impressions", current, comparison, changes),
  ].filter((row): row is EvidenceMetric => row !== null);

  const supportingRows = [
    metricRow("impressions", "Impressions", "number", "Ad impressions", current, comparison, changes),
    metricRow("clicks", "Clicks", "number", "Link/ad clicks", current, comparison, changes),
    metricRow("purchases", "Attributed purchases", "number", "Purchases attributed by Meta", current, comparison, changes),
    metricRow("purchaseValue", "Attributed purchase value", "money", "Purchase value attributed by Meta", current, comparison, changes),
  ].filter((row): row is EvidenceMetric => row !== null);

  const hasAttributedPurchases = numberValue(current.purchases) !== null || numberValue(comparison.purchases) !== null;

  return (
    <div className="border-t border-[var(--ws-border)]">
      <div className="bg-[var(--ws-selected)] px-4 py-4">
        <span className="text-xs font-semibold uppercase tracking-wide opacity-55">In plain English</span>
        <p className="mt-1 text-base font-semibold leading-6">{comparativeSummary(changes)}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs opacity-65">
          <span>Current: {formatWindow(observationStart, observationEnd)}</span>
          {comparisonStart && comparisonEnd ? <span>Previous: {formatWindow(comparisonStart, comparisonEnd)}</span> : null}
          {spendShare !== null ? <span>This campaign used {formatPercent(spendShare)} of tracked Meta spend.</span> : null}
        </div>
      </div>

      <div className="p-4">
        <div className="overflow-x-auto rounded-xl border border-[var(--ws-border)]">
          <div className="grid min-w-[620px] grid-cols-[minmax(180px,1.4fr)_1fr_1fr_0.85fr] gap-0 border-b border-[var(--ws-border)] px-3 py-2 text-xs font-semibold uppercase tracking-wide opacity-55">
            <span>Metric</span><span>Current</span><span>Previous</span><span>Change</span>
          </div>
          {metricRows.map((row) => (
            <div key={row.key} className="grid min-w-[620px] grid-cols-[minmax(180px,1.4fr)_1fr_1fr_0.85fr] items-center border-b border-[var(--ws-border)] px-3 py-3 last:border-b-0">
              <div className="pr-3"><strong className="block text-sm">{row.label}</strong><span className="mt-0.5 block text-xs opacity-55">{row.help}</span></div>
              <strong className="text-sm">{formatMetric(row.current, row.type, currency)}</strong>
              <span className="text-sm opacity-70">{formatMetric(row.comparison, row.type, currency)}</span>
              <ChangeValue value={row.change} metric={row.key} />
            </div>
          ))}
        </div>

        {supportingRows.length ? (
          <details className="mt-3 rounded-xl border border-[var(--ws-border)] px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold">More supporting numbers</summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {supportingRows.map((row) => (
                <div key={row.key} className="rounded-lg bg-[var(--ws-selected)] px-3 py-2">
                  <span className="text-xs opacity-55">{row.label}</span>
                  <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                    <strong>{formatMetric(row.current, row.type, currency)}</strong>
                    <span className="opacity-60">was {formatMetric(row.comparison, row.type, currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          </details>
        ) : null}

        <div className="mt-3 grid gap-1 text-xs opacity-55">
          <p>
            {source ? `${humanizeEvidenceKey(source)} · ` : ""}
            Percentage changes compare the current period with the immediately preceding comparison period. ROAS is shown as a multiple and CTR as a percentage.
          </p>
          <p>
            {currency
              ? `Spend, CPA, CPM and purchase value are shown in ${currency}.`
              : "The evidence source did not provide a currency, so Metrico does not assume one for monetary values."}
          </p>
          {hasAttributedPurchases ? <p>Meta-attributed purchases can be fractional because they are provider attribution values, not literal Shopify order counts.</p> : null}
        </div>
      </div>
    </div>
  );
}

type MetricType = "money" | "ratio" | "percent" | "number";
type EvidenceMetric = {
  key: string;
  label: string;
  help: string;
  type: MetricType;
  current: number;
  comparison: number;
  change: number | null;
};

function metricRow(
  key: string,
  label: string,
  type: MetricType,
  help: string,
  current: Record<string, unknown>,
  comparison: Record<string, unknown>,
  changes: Record<string, unknown>,
): EvidenceMetric | null {
  const currentValue = numberValue(current[key]);
  const comparisonValue = numberValue(comparison[key]);
  if (currentValue === null || comparisonValue === null) return null;
  return {
    key,
    label,
    help,
    type,
    current: currentValue,
    comparison: comparisonValue,
    change: numberValue(changes[key]),
  };
}

function ChangeValue({ value, metric }: { value: number | null; metric: string }) {
  if (value === null) return <span className="text-sm opacity-55">—</span>;
  const direction = value > 0 ? "↑" : value < 0 ? "↓" : "→";
  return <strong className={`text-sm ${changeTone(metric, value)}`}>{direction} {formatPercent(Math.abs(value))}</strong>;
}

function changeTone(metric: string, value: number) {
  if (value === 0) return "opacity-65";
  const lowerIsBetter = metric === "cpa" || metric === "cpm";
  const higherIsBetter = metric === "roas" || metric === "ctr";
  const good = (lowerIsBetter && value < 0) || (higherIsBetter && value > 0);
  const bad = (lowerIsBetter && value > 0) || (higherIsBetter && value < 0);
  if (good) return "text-emerald-600";
  if (bad) return "text-rose-600";
  return "opacity-75";
}

function comparativeSummary(changes: Record<string, unknown>) {
  const spend = numberValue(changes.spend);
  const roas = numberValue(changes.roas);
  const cpa = numberValue(changes.cpa);
  const ctr = numberValue(changes.ctr);
  const cpm = numberValue(changes.cpm);
  const parts: string[] = [];

  if (spend !== null) parts.push(`Spend ${directionWord(spend)} ${formatPercent(Math.abs(spend))}`);
  if (roas !== null) parts.push(`ROAS ${directionWord(roas)} ${formatPercent(Math.abs(roas))}`);
  if (cpa !== null) parts.push(`CPA ${directionWord(cpa)} ${formatPercent(Math.abs(cpa))}`);
  if (parts.length < 3 && ctr !== null) parts.push(`CTR ${directionWord(ctr)} ${formatPercent(Math.abs(ctr))}`);
  if (parts.length < 3 && cpm !== null) parts.push(`CPM ${directionWord(cpm)} ${formatPercent(Math.abs(cpm))}`);

  if (!parts.length) return "The current period moved enough versus the previous period to trigger this recommendation.";
  if (parts.length === 1) return `${parts[0]} versus the previous period.`;
  if (parts.length === 2) return `${parts[0]} while ${parts[1]} versus the previous period.`;
  return `${parts[0]}, ${parts[1]}, and ${parts[2]} versus the previous period.`;
}

function directionWord(value: number) {
  if (value > 0) return "increased";
  if (value < 0) return "fell";
  return "was unchanged";
}

function formatMetric(value: number, type: MetricType, currency: string | null) {
  if (type === "money") return currency ? formatMoney(value, currency) : formatNumber(Number(value.toFixed(2)));
  if (type === "ratio") return `${formatNumber(Number(value.toFixed(2)))}×`;
  if (type === "percent") return formatPercent(value);
  return formatNumber(Number(value.toFixed(2)));
}

function formatPercent(value: number) {
  const percent = value * 100;
  const rounded = Math.abs(percent) >= 100 ? Math.round(percent) : Number(percent.toFixed(1));
  return `${formatNumber(rounded)}%`;
}

function formatWindow(start: string, end: string) {
  return `${shortDate(start)} – ${shortDate(end)}`;
}

function shortDate(value: string) {
  const date = value.slice(0, 10);
  const [year, month, day] = date.split("-");
  const monthIndex = Number(month) - 1;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!year || !day || monthIndex < 0 || monthIndex > 11) return date;
  return `${months[monthIndex]} ${Number(day)}, ${year}`;
}

function EvidenceRows({ evidence, currency }: { evidence: Record<string, unknown>; currency: string | null }) {
  const rows = Object.entries(evidence)
    .filter(([key]) => !MERCHANT_HIDDEN_SCORE_KEYS.has(key))
    .slice(0, 18);
  if (!rows.length) return <p className="mt-2 text-sm opacity-70">No additional evidence was returned.</p>;
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {rows.map(([key, value]) => (
        <div key={key} className="rounded-lg border border-[var(--ws-border)] px-3 py-2">
          <dt className="text-xs uppercase opacity-60">{humanizeEvidenceKey(key)}</dt>
          <dd className="mt-1 text-sm font-medium">{displayValue(key, value, currency)}</dd>
        </div>
      ))}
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

function displayValue(key: string, value: unknown, currency: string | null): string {
  if (value === null || value === undefined) return "Unavailable";
  if (typeof value === "number") {
    if (percentageEvidenceKey(key)) return formatPercent(value);
    if (ratioEvidenceKey(key)) return `${formatNumber(Number(value.toFixed(2)))}×`;
    if (moneyEvidenceKey(key)) {
      return currency
        ? formatMoney(value, currency)
        : `${formatNumber(Number(value.toFixed(2)))} · currency not provided`;
    }
    if (key.toLowerCase().includes("dayscover")) return `${formatNumber(Number(value.toFixed(1)))} days`;
    if (key.toLowerCase().includes("unitsperday")) return `${formatNumber(Number(value.toFixed(2)))}/day`;
    return Number.isInteger(value) ? formatNumber(value) : formatNumber(Number(value.toFixed(2)));
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return enumLikeValue(value) ? titleCase(value) : value;
  if (Array.isArray(value)) return value.length ? value.map((item) => displayValue(key, item, currency)).join(", ") : "None";
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([nestedKey]) => !MERCHANT_HIDDEN_SCORE_KEYS.has(nestedKey));
    if (!entries.length) return "None";
    return entries
      .slice(0, 8)
      .map(([nestedKey, nested]) => `${humanizeEvidenceKey(nestedKey)}: ${displayValue(nestedKey, nested, currency)}`)
      .join(" · ");
  }
  return String(value);
}

function percentageEvidenceKey(key: string) {
  const normalized = key.toLowerCase();
  return normalized === "ctr" || normalized === "ctrdelta" || normalized.includes("pct") || /(share|coverage)$/.test(normalized);
}

function ratioEvidenceKey(key: string) {
  return key.toLowerCase().includes("roas");
}

function moneyEvidenceKey(key: string) {
  const normalized = key.toLowerCase();
  return ["spend", "revenue", "value", "cpa", "cpc", "cpm", "cogs", "contribution"].some((token) => normalized.includes(token));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function enumLikeValue(value: string) {
  return /^[A-Z0-9_ -]+$/.test(value) && /[_ ]/.test(value);
}
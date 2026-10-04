"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { getUnifiedAdvertisingOverview, getUnifiedDecisions, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import type { IntelligenceRecommendation, RecommendationLifecycleState } from "@/modules/intelligence/intelligence.types";
import { useRecommendationLifecycle } from "@/modules/recommendations/recommendation-lifecycle";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber } from "@/shared/lib/format";
import { recommendationsForView, type IntelligenceView } from "../intelligence.selectors";
import { IntelligenceNav } from "./IntelligenceNav";
import { UnifiedRecommendationCard } from "./UnifiedRecommendationCard";

type LifecycleFilter = "ACTIVE" | RecommendationLifecycleState | "ALL";

const lifecycleFilters: Array<{ value: LifecycleFilter; label: string }> = [
  { value: "ACTIVE", label: "Active" },
  { value: "OPEN", label: "Open" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "ALL", label: "All" },
];

const viewCopy: Record<IntelligenceView, { eyebrow: string; title: string; description: string }> = {
  all: { eyebrow: "Intelligence", title: "Findings", description: "Prioritized deterministic findings across commerce, inventory, paid media and storefront behavior." },
  opportunities: { eyebrow: "Intelligence", title: "Opportunities", description: "Actions worth investigating because a deterministic Metrico threshold was crossed." },
  risks: { eyebrow: "Intelligence", title: "Risks", description: "Economics, delivery, inventory, mapping and data-availability signals that need attention." },
};

export function IntelligenceScreen({ view = "all" }: { view?: IntelligenceView }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.toUpperCase() || undefined;
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const activeStoreIdRef = useRef(storeId);
  activeStoreIdRef.current = storeId;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleFilter>("ACTIVE");
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const request = { ...period.range, provider, accountId, currency };
  const catalogRequest = { ...period.range, provider };

  const snapshot = useApiResource(
    storeId ? `unified-decisions:${storeId}:${unifiedRangeKey(request)}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, request, { fresh }),
  );
  const scopeCatalog = useApiResource(
    storeId ? `unified-advertising:${storeId}:${unifiedRangeKey(catalogRequest)}` : null,
    () => getUnifiedAdvertisingOverview(storeId!, catalogRequest),
  );
  const recommendations = useMemo(() => snapshot.data?.recommendations ?? [], [snapshot.data?.recommendations]);
  const lifecycle = useRecommendationLifecycle(storeId, recommendations);
  const viewItems = useMemo(() => recommendationsForView(recommendations, view), [recommendations, view]);
  const lifecycleCounts = useMemo(() => {
    const counts: Record<RecommendationLifecycleState, number> = { OPEN: 0, REVIEWED: 0, RESOLVED: 0, DISMISSED: 0 };
    for (const recommendation of viewItems) counts[lifecycle.getState(recommendation)] += 1;
    return counts;
  }, [lifecycle, viewItems]);
  const items = useMemo(() => viewItems.filter((recommendation) => {
    const state = lifecycle.getState(recommendation);
    if (lifecycleFilter === "ALL") return true;
    if (lifecycleFilter === "ACTIVE") return state === "OPEN" || state === "REVIEWED";
    return state === lifecycleFilter;
  }), [lifecycle, lifecycleFilter, viewItems]);
  const urgentCount = useMemo(() => viewItems.filter((item) => item.severity === "CRITICAL" || item.severity === "HIGH").length, [viewItems]);
  const growthCount = useMemo(() => viewItems.filter((item) => item.decisionAction === "SCALE" || item.decisionAction === "TEST").length, [viewItems]);
  const defensiveCount = useMemo(() => viewItems.filter((item) => item.decisionAction === "PAUSE" || item.decisionAction === "REDUCE").length, [viewItems]);
  const copy = viewCopy[view];

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    replaceParams(params);
  }

  async function changeLifecycle(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
    const mutationStoreId = storeId;
    if (!mutationStoreId) return;
    setLifecycleError(null);
    try {
      await lifecycle.setState(recommendation, next);
      if (activeStoreIdRef.current !== mutationStoreId) return;
      await snapshot.reload();
    } catch (error) {
      if (activeStoreIdRef.current !== mutationStoreId) return;
      setLifecycleError(errorMessage(error, "Decision workflow state could not be saved."));
      await snapshot.reload();
    }
  }

  const currencies = [...new Set(scopeCatalog.data?.providerEvidence.map((entry) => entry.currency).filter((value): value is string => Boolean(value)) ?? [])];
  const activeCount = lifecycleCounts.OPEN + lifecycleCounts.REVIEWED;

  return (
    <div className="feature-page v1-recommendations-page intelligence-inbox-page">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={snapshot.loading} onChange={changePeriod} />
            <button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh</button>
          </>
        }
      />

      <IntelligenceNav />
      <AdvertisingProviderScope provider={provider} />

      <section className="advertising-provider-scope" aria-label="Finding scope">
        <label>
          <span>Account</span>
          <select aria-label="Decision account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}>
            <option value="">All selected accounts</option>
            {(scopeCatalog.data?.accounts ?? []).map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}
          </select>
        </label>
        <label>
          <span>Currency</span>
          <select aria-label="Decision currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}>
            <option value="">All currencies</option>
            {currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </label>
        <Link className="text-action" href="/app/settings/data-quality">Data availability →</Link>
      </section>

      {snapshot.data ? (
        <section className="intelligence-summary-strip" aria-label="Finding summary">
          <div><span>Active findings</span><strong>{formatNumber(activeCount)}</strong><small>Open or under review</small></div>
          <div data-tone={urgentCount ? "danger" : "neutral"}><span>High priority</span><strong>{formatNumber(urgentCount)}</strong><small>Critical or high severity</small></div>
          <div data-tone={growthCount ? "good" : "neutral"}><span>Growth moves</span><strong>{formatNumber(growthCount)}</strong><small>Scale or test actions</small></div>
          <div data-tone={defensiveCount ? "warn" : "neutral"}><span>Defensive moves</span><strong>{formatNumber(defensiveCount)}</strong><small>Pause or reduce actions</small></div>
        </section>
      ) : null}

      {snapshot.loading && !snapshot.data ? <StatePanel eyebrow="METRICO" title="Loading current findings…" /> : null}
      {snapshot.error ? <StatePanel tone="error" eyebrow="INTELLIGENCE" title="Findings could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}
      {lifecycleError ? <StatePanel tone="error" eyebrow="WORKFLOW" title="Workflow state could not be saved." description={lifecycleError} action={<button className="secondary-button" type="button" onClick={() => setLifecycleError(null)}>Dismiss</button>} /> : null}

      {snapshot.data?.evaluationBounds.truncated ? (
        <StatePanel tone="warning" eyebrow="BOUNDED EVALUATION" title="This evaluation used bounded entity sets." description={`Metrico evaluated up to ${formatNumber(snapshot.data.evaluationBounds.campaigns)} campaigns/groups/ads and ${formatNumber(snapshot.data.evaluationBounds.products)} products. Findings do not imply inspection beyond those reported bounds.`} />
      ) : null}

      {snapshot.data ? (
        <section className="v1-data-surface intelligence-inbox-surface">
          <div className="v1-data-toolbar">
            <div><span>Findings</span><h2>{formatNumber(items.length)} shown · {formatNumber(activeCount)} active</h2></div>
            <small className="filter-result-count">{snapshot.data.window.current.from} → {snapshot.data.window.current.to}</small>
          </div>

          {viewItems.length ? (
            <>
              <div className="inventory-filter-row" aria-label="Decision status filters">
                {lifecycleFilters.map((filter) => {
                  const count = filter.value === "ALL" ? viewItems.length : filter.value === "ACTIVE" ? activeCount : lifecycleCounts[filter.value];
                  return <button key={filter.value} className={lifecycleFilter === filter.value ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setLifecycleFilter(filter.value)}>{filter.label} · {count}</button>;
                })}
              </div>
              {items.length ? (
                <div className="grid gap-2 p-3">
                  {items.map((recommendation) => (
                    <UnifiedRecommendationCard
                      key={recommendation.occurrenceKey}
                      recommendation={recommendation}
                      lifecycleState={lifecycle.getState(recommendation)}
                      lifecyclePending={lifecycle.isPending(recommendation)}
                      navigationScope={request}
                      onLifecycleChange={(next) => changeLifecycle(recommendation, next)}
                    />
                  ))}
                </div>
              ) : <StatePanel title={`No ${lifecycleFilter.toLowerCase()} findings in this view.`} description="Change the workflow filter to review another lifecycle state." />}
            </>
          ) : <StatePanel title="Nothing matches this view right now." description="No eligible deterministic finding crossed the current rule thresholds for this provider/account/currency/date scope." />}
        </section>
      ) : null}
    </div>
  );
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function currencyOptions(values: string[], selected?: string) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}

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
  analyticsPeriodPreset,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { errorMessage } from "@/shared/lib/error-message";
import { formatNumber, relativeTime } from "@/shared/lib/format";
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
  all: {
    eyebrow: "Intelligence",
    title: "Decisions",
    description: "Cross-provider deterministic findings from Shopify, paid media, mappings, inventory and first-party storefront evidence.",
  },
  opportunities: {
    eyebrow: "Intelligence",
    title: "Opportunities",
    description: "Deterministic evidence worth investigating or testing next; confidence is an evidence rubric, not a probability.",
  },
  risks: {
    eyebrow: "Intelligence",
    title: "Risks",
    description: "Economics, delivery, mapping, inventory and data-quality signals that need attention across connected providers.",
  },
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
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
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
  const viewItems = useMemo(
    () => recommendationsForView(recommendations, view),
    [recommendations, view],
  );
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
  const copy = viewCopy[view];

  if (!store) return null;

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, { scroll: false });
  }

  async function changeLifecycle(recommendation: IntelligenceRecommendation, next: RecommendationLifecycleState) {
    const mutationStoreId = storeId;
    if (!mutationStoreId) return;
    setLifecycleError(null);
    try {
      await lifecycle.setState(recommendation, next);
      if (activeStoreIdRef.current !== mutationStoreId) return;
      // The backend invalidates its decision caches after lifecycle writes. Reload this exact
      // provider/account/currency/date scope immediately so workflow counts and card state reconcile
      // without a page refresh; the lifecycle hook also clears the frontend resource-cache epoch so
      // a later Home mount cannot reuse the pre-mutation decision response.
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
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={snapshot.loading} onChange={setPeriod} /><button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh evidence</button></>}
      />

      <IntelligenceNav />
      <AdvertisingProviderScope provider={provider} />

      <section className="v3-home-summary" aria-label="Decision scope">
        <div><span>Decision scope</span><strong>Backend-owned deterministic interpretation</strong><small>Provider/account/currency/date filters propagate into evidence, quality and lifecycle-decorated recommendations.</small></div>
        <div className="flex flex-wrap gap-2">
          <label className="v1-search"><span>Account</span><select aria-label="Decision account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}><option value="">All selected accounts</option>{(scopeCatalog.data?.accounts ?? []).map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}</select></label>
          <label className="v1-search"><span>Currency</span><select aria-label="Decision currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}><option value="">All currencies</option>{currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
        </div>
      </section>

      {snapshot.loading && !snapshot.data ? <StatePanel eyebrow="STRIDE" title="Loading current cross-provider findings…" /> : null}
      {snapshot.error ? <StatePanel tone="error" eyebrow="INTELLIGENCE" title="Unified decisions could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}
      {lifecycleError ? <StatePanel tone="error" eyebrow="WORKFLOW" title="Workflow state could not be saved." description={lifecycleError} action={<button className="secondary-button" type="button" onClick={() => setLifecycleError(null)}>Dismiss</button>} /> : null}

      {snapshot.data ? (
        <>
          <section className="v1-recommendation-principles">
            <div><span>Evaluated</span><strong>{relativeTime(snapshot.data.generatedAt)}</strong><small>{snapshot.data.window.current.from} → {snapshot.data.window.current.to}</small></div>
            <div><span>Evidence quality</span><strong>{snapshot.data.dataQuality.confidence}</strong><small>{snapshot.data.dataQuality.items.filter((item) => item.status !== "HEALTHY").length} active limitations</small></div>
            <div><span>Confidence model</span><strong>LOW / MEDIUM / HIGH</strong><small>Deterministic evidence rubric · not a probability</small></div>
            <div><span>Evaluation</span><strong>{snapshot.data.evaluationBounds.truncated ? "Bounded" : "Complete within bounds"}</strong><small>Up to {formatNumber(snapshot.data.evaluationBounds.campaigns)} campaigns / groups / ads and {formatNumber(snapshot.data.evaluationBounds.products)} products</small></div>
          </section>

          {snapshot.data.evaluationBounds.truncated ? <StatePanel tone="warning" eyebrow="BOUNDED EVALUATION" title="The decision audit was deliberately bounded." description="The backend reports when the evaluated entity set is truncated; this feed does not imply exhaustive inspection beyond those bounds." /> : null}

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Findings</span><h2>{formatNumber(items.length)} shown · {formatNumber(activeCount)} active</h2></div>
              <div className="flex items-center gap-2"><StatusBadge status={snapshot.data.dataQuality.confidence} tone={snapshot.data.dataQuality.confidence === "HIGH" ? "good" : snapshot.data.dataQuality.confidence === "MEDIUM" ? "warn" : "danger"} /><Link className="text-action" href="/app/settings/data-quality">Data quality →</Link></div>
            </div>

            {viewItems.length ? (
              <>
                <div className="inventory-filter-row" aria-label="Decision status filters">
                  {lifecycleFilters.map((filter) => {
                    const count = filter.value === "ALL"
                      ? viewItems.length
                      : filter.value === "ACTIVE"
                        ? activeCount
                        : lifecycleCounts[filter.value];
                    return <button key={filter.value} className={lifecycleFilter === filter.value ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setLifecycleFilter(filter.value)}>{filter.label} · {count}</button>;
                  })}
                </div>
                {items.length ? <div className="grid gap-3 p-3">
                  {items.map((recommendation) => <UnifiedRecommendationCard
                    key={recommendation.occurrenceKey}
                    recommendation={recommendation}
                    lifecycleState={lifecycle.getState(recommendation)}
                    lifecyclePending={lifecycle.isPending(recommendation)}
                    navigationScope={request}
                    onLifecycleChange={(next) => changeLifecycle(recommendation, next)}
                  />)}
                </div> : <StatePanel title={`No ${lifecycleFilter.toLowerCase()} findings in this view.`} description="Change the workflow filter to review another lifecycle state." />}
              </>
            ) : (
              <StatePanel title="Nothing matches this view right now." description="No eligible deterministic finding crossed the current rule thresholds for this provider/account/currency/date scope." />
            )}
          </section>

          <section className="v1-source-footer">
            <div><span>Confidence</span><strong>Evidence quality, not probability.</strong><small>{snapshot.data.confidenceModel.criteria.MEDIUM}</small></div>
            <div><span>Truth boundaries</span><strong>Shopify commerce · provider attribution · first-party Pixel observation.</strong><small>{snapshot.data.limitations.slice(0, 2).join(" · ")}</small></div>
          </section>
        </>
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

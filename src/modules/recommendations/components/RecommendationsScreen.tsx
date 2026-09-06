"use client";

import Link from "next/link";
import { getIntelligenceSnapshot } from "@/modules/intelligence/intelligence.api";
import { RecommendationCard } from "@/modules/intelligence/components/RecommendationCard";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";

export function RecommendationsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const snapshot = useApiResource(
    storeId ? `recommendations:${storeId}` : null,
    () => getIntelligenceSnapshot(storeId!),
  );

  if (!store) return null;

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow="Intelligence · recommendations"
        title="Recommendations"
        description="Real V1 recommendations are computed on demand from deterministic rules and historical evidence. They are advisory: Stride never changes Meta budgets or status automatically."
        actions={<><Link className="secondary-button" href="/app/intelligence">Decision feed</Link><button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh</button></>}
      />

      <section className="v1-recommendation-principles">
        <div><span>Source</span><strong>Versioned deterministic rules</strong><small>No predictive ML is required for V1.</small></div>
        <div><span>Evidence</span><strong>Current + comparison periods</strong><small>Observed deltas, mapping, economics and quality.</small></div>
        <div><span>Lifecycle</span><strong>Read-only for now</strong><small>Backend main computes findings on demand and does not persist review/dismiss state yet.</small></div>
        <div><span>Meta mutations</span><strong>Never automatic</strong><small>Recommendations remain merchant-controlled and auditable.</small></div>
      </section>

      {snapshot.loading ? <StatePanel eyebrow="RECOMMENDATIONS" title="Evaluating current evidence…" /> : null}
      {snapshot.error ? <StatePanel tone="error" title="Recommendations could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}

      {snapshot.data ? (
        <section className="v1-data-surface">
          <div className="v1-data-toolbar">
            <div><span>Computed {relativeTime(snapshot.data.evaluatedAt)}</span><h2>{formatNumber(snapshot.data.recommendations.length)} current recommendations</h2></div>
            <StatusBadge status="READ ONLY" tone="info" />
          </div>

          {snapshot.data.recommendations.length ? (
            <div className="grid gap-4 p-4">
              {snapshot.data.recommendations.map((recommendation) => (
                <RecommendationCard
                  key={`${recommendation.ruleId}:${recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title}`}
                  recommendation={recommendation}
                  lifecycleNote="Current backend main computes this finding on demand; review/dismiss/resolve persistence is not implemented yet."
                />
              ))}
            </div>
          ) : (
            <StatePanel title="No recommendation rules fired in the current evidence window." description="This is a real empty state, not a placeholder. Check Data Quality if you expected findings but the available evidence is limited." action={<Link className="secondary-button" href="/app/settings/data-quality">Open Data Quality</Link>} />
          )}
        </section>
      ) : null}
    </div>
  );
}

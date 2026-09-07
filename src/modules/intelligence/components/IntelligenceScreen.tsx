"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { getIntelligenceSnapshot } from "../intelligence.api";
import { recommendationsForView, type IntelligenceView } from "../intelligence.selectors";
import { IntelligenceNav } from "./IntelligenceNav";
import { RecommendationCard } from "./RecommendationCard";

const viewCopy: Record<IntelligenceView, { eyebrow: string; title: string; description: string }> = {
  all: {
    eyebrow: "Intelligence",
    title: "Decision Feed",
    description: "Ranked findings from your current commerce, advertising and mapping evidence.",
  },
  opportunities: {
    eyebrow: "Intelligence",
    title: "Opportunities",
    description: "Historically strong signals worth investigating or testing next.",
  },
  risks: {
    eyebrow: "Intelligence",
    title: "Risks",
    description: "Economics, delivery, mapping and inventory signals that need attention.",
  },
};

export function IntelligenceScreen({ view = "all" }: { view?: IntelligenceView }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const snapshot = useApiResource(
    storeId ? `intelligence:${storeId}` : null,
    ({ fresh }) => getIntelligenceSnapshot(storeId!, { fresh }),
  );
  const items = useMemo(
    () => recommendationsForView(snapshot.data?.recommendations ?? [], view),
    [snapshot.data?.recommendations, view],
  );
  const copy = viewCopy[view];

  if (!store) return null;

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        actions={<button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh</button>}
      />

      <IntelligenceNav />

      {snapshot.loading ? <StatePanel eyebrow="STRIDE" title="Loading current findings…" /> : null}
      {snapshot.error ? <StatePanel tone="error" eyebrow="INTELLIGENCE" title="Intelligence could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}

      {snapshot.data ? (
        <>
          <section className="v1-recommendation-principles">
            <div><span>Evaluated</span><strong>{relativeTime(snapshot.data.evaluatedAt)}</strong><small>{snapshot.data.windows.decision.from} → {snapshot.data.windows.decision.to}</small></div>
            <div><span>Evidence</span><strong>{formatNumber(snapshot.data.evidence.commerceRows)} commerce rows</strong><small>{formatNumber(snapshot.data.evidence.metaRows)} Meta rows</small></div>
            <div><span>Mapping coverage</span><strong>{percent(snapshot.data.evidence.mappingCoverage)}</strong><small>Exact Product × Ads evidence</small></div>
            <div><span>Cost coverage</span><strong>{percent(snapshot.data.evidence.costCoverage)}</strong><small>Available unit-cost coverage</small></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Findings</span><h2>{items.length ? `${formatNumber(items.length)} findings` : "No findings"}</h2></div>
              <Link className="text-action" href="/app/settings/data-quality">Data quality →</Link>
            </div>

            {items.length ? (
              <div className="grid gap-3 p-3">
                {items.map((recommendation) => <RecommendationCard key={`${recommendation.ruleId}:${recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title}`} recommendation={recommendation} />)}
              </div>
            ) : (
              <StatePanel title="Nothing matches this view right now." description="No eligible findings crossed the current rule thresholds." />
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function percent(value: number) {
  return `${(value * 100).toFixed(0)}%`;
}

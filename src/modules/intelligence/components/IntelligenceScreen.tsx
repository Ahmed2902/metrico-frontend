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
import { RecommendationCard } from "./RecommendationCard";

const viewCopy: Record<IntelligenceView, { eyebrow: string; title: string; description: string }> = {
  all: {
    eyebrow: "Intelligence · decision feed",
    title: "What deserves investigation now",
    description: "Deterministic findings ranked from real Shopify commerce, Meta advertising and Stride mapping evidence. Every item keeps its limitations and attribution precision visible.",
  },
  opportunities: {
    eyebrow: "Intelligence · opportunities",
    title: "Observed opportunities",
    description: "Historically strong commerce signals that may deserve a controlled paid test when mapping and data quality are sufficient.",
  },
  risks: {
    eyebrow: "Intelligence · risks",
    title: "Observed risks",
    description: "Campaign, creative, economics, mapping and trusted-inventory conflicts derived from historical evidence—not predictions.",
  },
};

export function IntelligenceScreen({ view = "all" }: { view?: IntelligenceView }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const snapshot = useApiResource(
    storeId ? `intelligence:${storeId}` : null,
    () => getIntelligenceSnapshot(storeId!),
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
        actions={<button className="secondary-button" type="button" onClick={() => void snapshot.reload()}>Refresh evidence</button>}
      />

      {snapshot.loading ? <StatePanel eyebrow="STRIDE" title="Evaluating current evidence…" description="Reading completed historical windows and applying deterministic V1 rules." /> : null}
      {snapshot.error ? <StatePanel tone="error" eyebrow="INTELLIGENCE" title="Decision intelligence could not be loaded." description={snapshot.error} action={<button className="secondary-button" onClick={() => void snapshot.reload()}>Retry</button>} /> : null}

      {snapshot.data ? (
        <>
          <section className="v1-recommendation-principles">
            <div><span>Evaluated</span><strong>{relativeTime(snapshot.data.evaluatedAt)}</strong><small>{snapshot.data.windows.decision.from} → {snapshot.data.windows.decision.to}</small></div>
            <div><span>Evidence</span><strong>{formatNumber(snapshot.data.evidence.commerceRows)} commerce rows</strong><small>{formatNumber(snapshot.data.evidence.metaRows)} Meta insight rows</small></div>
            <div><span>Mapping coverage</span><strong>{percent(snapshot.data.evidence.mappingCoverage)}</strong><small>Exact Product × Ads evidence</small></div>
            <div><span>Cost coverage</span><strong>{percent(snapshot.data.evidence.costCoverage)}</strong><small>Controls contribution conclusions</small></div>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar">
              <div><span>Ranked findings</span><h2>{items.length ? `${formatNumber(items.length)} findings` : "No findings in this view"}</h2></div>
              <div className="flex flex-wrap gap-2">
                <Link className="secondary-button" href="/app/settings/data-quality">Data quality</Link>
                <Link className="secondary-button" href="/app/intelligence/product-ads">Product × Ads</Link>
              </div>
            </div>

            {items.length ? (
              <div className="grid gap-4 p-4">
                {items.map((recommendation) => <RecommendationCard key={`${recommendation.ruleId}:${recommendation.entityId ?? recommendation.externalEntityId ?? recommendation.title}`} recommendation={recommendation} />)}
              </div>
            ) : (
              <StatePanel title="No deterministic findings match this view." description="That can mean the evidence is healthy, the thresholds were not crossed, or data-quality limitations prevent a stronger conclusion." />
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

"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

export function RecommendationsScreen() {
  const { store } = useSession();
  if (!store) return null;

  return (
    <div className="feature-page v1-recommendations-page">
      <PageHeader
        eyebrow="Intelligence · recommendation lifecycle"
        title="Recommendations"
        description="V1 recommendations are deterministic, evidence-backed and reviewable. This UI is ready for backend #41, but it still makes no recommendation API request until that contract exists on main."
        actions={<Link className="secondary-button" href="/app/intelligence">Decision feed</Link>}
      />

      <section className="v1-recommendation-principles">
        <div><span>Source</span><strong>Versioned deterministic rules</strong><small>No predictive ML is required for V1.</small></div>
        <div><span>Evidence</span><strong>Current + comparison periods</strong><small>Observed deltas, blockers, mapping and quality.</small></div>
        <div><span>Merchant actions</span><strong>Review · Accept · Dismiss · Resolve</strong><small>Lifecycle becomes future V2 training data.</small></div>
        <div><span>Meta mutations</span><strong>Never automatic</strong><small>V1 remains advisory and auditable.</small></div>
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Recommendation anatomy</span><h2>Every card must explain itself</h2></div>
          <StatusBadge status="BACKEND CONTRACT PENDING" tone="info" />
        </div>

        <article className="v1-recommendation-example">
          <div className="v1-recommendation-example-head">
            <div><StatusBadge status="HIGH" tone="warn" /><span>Campaign efficiency deterioration</span><strong>Campaign example</strong></div>
            <SourceBadge source="META" />
          </div>
          <div className="v1-recommendation-example-grid">
            <section><span>What happened</span><p>Spend increased while Meta-attributed efficiency weakened versus the comparison period.</p></section>
            <section><span>Why Stride would flag it</span><p>The V1 rule requires enough spend/impressions/actions, then checks observed ROAS, CPA, CTR, CPC and CPM movement.</p></section>
            <section><span>Evidence</span><ul><li>Current period vs historical baseline</li><li>Observed driver deltas</li><li>Provider attribution source</li><li>Data-quality blockers/caveats</li></ul></section>
            <section><span>Suggested investigation</span><p>Inspect audience and creative delivery before increasing spend. This is not a prediction or an exact budget instruction.</p></section>
          </div>
          <div className="v1-recommendation-example-actions"><button disabled>Mark reviewed</button><button disabled>Dismiss</button><Link href="/app/ads/campaigns">Open campaign evidence →</Link></div>
        </article>

        <StatePanel
          eyebrow="HONEST V1 STATE"
          title="Recommendation persistence is not on backend main yet."
          description="When GET /intelligence/recommendations and PATCH /intelligence/recommendations/:id/status land, this route can populate real cards and lifecycle actions without changing the interaction model."
          action={<Link className="secondary-button" href="/app/intelligence">Back to intelligence</Link>}
        />
      </section>
    </div>
  );
}

import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

const decisions = [
  { decision: "SCALE", detail: "Healthy cover + efficient paid demand", tone: "good" as const },
  { decision: "HOLD", detail: "Current pressure remains inside safe range", tone: "info" as const },
  { decision: "REDUCE", detail: "Demand pressure approaches replenishment risk", tone: "warn" as const },
  { decision: "PAUSE", detail: "Paid demand can accelerate an imminent stockout", tone: "danger" as const },
];

export function RecommendationsScreen() {
  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Decision layer"
        title="Recommendations"
        description="SCALE, HOLD, REDUCE, and PAUSE will combine Shopify supply truth with mapped Meta paid-demand evidence."
        actions={<Link className="secondary-button" href="/app/integrations">Data sources</Link>}
      />

      <section className="surface-card recommendation-preview-card">
        <div className="surface-card-head"><div><span>Recommendation engine</span><h2>Shopify is ready. Paid-demand evidence is still required.</h2></div><StatusBadge status="WAITING FOR META" tone="warn" /></div>
        <div className="decision-preview-grid">
          {decisions.map((item) => <article key={item.decision}><StatusBadge status={item.decision} tone={item.tone} /><strong>{item.detail}</strong><small>Inventory coverage · sales velocity · spend · ROAS · mapping confidence · forecast impact</small></article>)}
        </div>
        <div className="recommendation-guardrail"><span>V1 guardrail</span><strong>No automatic ad mutations.</strong><p>Every recommendation will show the evidence and forecast behind the action. Merchant confirmation remains outside the recommendation engine.</p></div>
      </section>
    </div>
  );
}

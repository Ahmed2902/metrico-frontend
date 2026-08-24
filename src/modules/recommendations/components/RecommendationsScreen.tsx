"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import { MetricCard } from "@/shared/components/ui/MetricCard";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

export function RecommendationsScreen() {
  const { store } = useSession();

  if (!store) return null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Decision layer · preview"
        title="Recommendations"
        description="The recommendation workspace is intentionally preserved while the intelligence engine is still being implemented. This page makes no recommendation API request."
        actions={<Link className="secondary-button" href="/app/integrations">Data sources</Link>}
      />

      <section className="metric-card-grid recommendation-preview-metrics" aria-label="Recommendation preview metrics">
        <MetricCard label="Scale" value="—" detail="Efficient demand with enough supply room" tone="good" />
        <MetricCard label="Reduce / pause" value="—" detail="Unsafe or inefficient demand pressure" tone="warn" />
        <MetricCard label="Hold / test" value="—" detail="Steady pressure or controlled experimentation" />
        <MetricCard label="Needs more data" value="—" detail="Ambiguous evidence stays unresolved" />
      </section>

      <section className="overview-health-row">
        <div><span>Engine</span><strong>Not enabled</strong><small>UI preview only</small></div>
        <div><span>Shopify</span><strong>{store.shopifyConnection?.status ?? "Not connected"}</strong><small>Commerce + inventory truth</small></div>
        <div><span>Meta</span><strong>{store.metaConnection?.status ?? "Not connected"}</strong><small>Connection state only</small></div>
        <div><span>TikTok</span><strong>{store.tiktokConnection?.status ?? "Not connected"}</strong><small>Connection state only</small></div>
        <div><span>Automatic mutations</span><strong>Off</strong><small>Merchant stays in control</small></div>
      </section>

      <section className="surface-card table-surface recommendation-preview-table">
        <div className="surface-card-head">
          <div><span>Decision queue</span><h2>Evidence-backed actions will appear here</h2></div>
          <StatusBadge status="PREVIEW" tone="info" />
        </div>
        <div className="table-wrap" aria-hidden="true">
          <table className="premium-table">
            <thead><tr><th>Decision</th><th>Product</th><th>Why</th><th>Supply</th><th>Paid evidence</th><th>Confidence</th><th /></tr></thead>
            <tbody>
              <tr className="preview-table-row">
                <td><StatusBadge status="—" /></td>
                <td><div className="table-primary"><strong>Product signal</strong><span>Waiting for the decision engine</span></div></td>
                <td><div className="table-primary"><strong>Evidence explanation</strong><span>Inventory, commerce, mapping, and paid context</span></div></td>
                <td><div className="table-primary"><strong>—</strong><span>Runway and restock context</span></div></td>
                <td><div className="table-primary"><strong>—</strong><span>Provider-specific evidence</span></div></td>
                <td className="numeric-cell"><strong>—</strong></td>
                <td><span className="row-action">Inspect ↗</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <StatePanel
          eyebrow="NOT ACTIVE YET"
          title="No recommendation request is being sent."
          description="We can finish the data integrations and product experience first. When the intelligence engine is ready, it can populate this existing interface without exposing a broken endpoint in production."
          action={<Link className="secondary-button" href="/app/overview">Back to operations</Link>}
        />
      </section>

      <div className="recommendation-guardrail">
        <span>Planned safety rule</span>
        <strong>Recommendations stay advisory and auditable.</strong>
        <p>The interface is designed around merchant review. Enabling the future engine will not imply automatic budget or campaign mutations.</p>
      </div>
    </div>
  );
}

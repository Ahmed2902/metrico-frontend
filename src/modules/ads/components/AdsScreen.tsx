import Link from "next/link";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

const futureRows = [
  { label: "Campaigns", detail: "Objective, budget, bid strategy, promoted object" },
  { label: "Ad sets", detail: "Optimization, targeting, attribution, learning state" },
  { label: "Ads + creative", detail: "Creative assets, destinations, tracking, issues" },
  { label: "Needs mapping", detail: "Product, option, and variant mapping evidence" },
];

export function AdsScreen() {
  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Paid demand · Meta"
        title="Ads"
        description="This workspace will join Meta performance with Shopify supply only after the Meta provider sync and evidence-backed mapping layer are live."
        actions={<Link className="secondary-button" href="/app/integrations">Integrations</Link>}
      />

      <section className="surface-card meta-preview-card">
        <div className="surface-card-head"><div><span>Provider status</span><h2>Meta is the next data source</h2></div><StatusBadge status="NOT CONNECTED" /></div>
        <div className="meta-preview-layout">
          <div className="meta-preview-copy">
            <strong>We are not filling this page with fake campaigns.</strong>
            <p>Once Meta OAuth and sync land, this page will consume real campaign, ad-set, ad, creative, Insights, and product-mapping data. Shopify inventory will remain visible beside the promoted scope.</p>
            <Link className="primary-button" href="/app/integrations">View integration status</Link>
          </div>
          <div className="meta-preview-list">
            {futureRows.map((row, index) => <div key={row.label}><span>0{index + 1}</span><div><strong>{row.label}</strong><small>{row.detail}</small></div></div>)}
          </div>
        </div>
      </section>
    </div>
  );
}

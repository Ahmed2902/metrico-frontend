import type { ReactNode } from "react";
import { SAMPLE_LABEL, SAMPLE_CAMPAIGNS, SAMPLE_FUNNEL, SAMPLE_STAGES } from "../landing-sample-data";

/* Each card shows a small drawn piece of the product, with sample numbers. Drawn in HTML, so it stays sharp, light and readable on a phone. */
function Bars({ rows }: { rows: readonly { label: string; share: number; value: string; tone?: "green" }[] }) {
  return (
    <ul className="lp-bars">
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span><strong>{row.value}</strong>
          <i aria-hidden="true"><b data-tone={row.tone} style={{ inlineSize: `${row.share}%` }} /></i>
        </li>
      ))}
    </ul>
  );
}

function Campaigns() {
  return (
    <ul className="lp-campaigns">
      {SAMPLE_CAMPAIGNS.map((row) => (
        <li key={row.name}><span>{row.name}</span><strong>{row.spend}</strong><span className="lp-chip" data-tone={row.tone}>{row.step}</span></li>
      ))}
    </ul>
  );
}

const cards: { id: string; title: string; body: string; sample: string; visual: ReactNode }[] = [
  { id: "stage", title: "Money by stage", body: "From Shopify sales to cash in your hands: Bosta COD cash and its COD fee, and Paymob or Kashier payments matched to orders by exact order number only.", sample: "Money by stage", visual: <Bars rows={SAMPLE_STAGES} /> },
  { id: "ads", title: "Ad decisions", body: "Spend and results for every campaign in Meta Ads, TikTok Ads and Google Ads, with a suggested next step. Metrico never changes your campaigns.", sample: "Campaigns", visual: <Campaigns /> },
  { id: "journeys", title: "Visitor journeys", body: "See where visitors leave your storefront, and on which device, matched to your Shopify orders.", sample: "Storefront funnel", visual: <Bars rows={SAMPLE_FUNNEL} /> },
];

export function FeatureTrio() {
  return (
    <section id="outcomes" className="lp-trio" data-track-view="value_props_view" aria-labelledby="outcomes-title">
      <div className="lp-container">
        <header className="lp-section-head" data-reveal>
          <h2 id="outcomes-title">One system for money, ads and <em>visitors</em>.</h2>
        </header>
        <div className="lp-trio-grid" data-reveal>
          {cards.map((card) => (
            <article className="lp-trio-card" key={card.id} id={`feature-${card.id}`}>
              <div className="lp-trio-copy">
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </div>
              <figure className="lp-trio-visual" aria-label={`${card.sample}, shown with sample data`}>
                {card.visual}
                <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
              </figure>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

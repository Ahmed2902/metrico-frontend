import { IconTile, type LandingIconName } from "./LandingIcons";

const cards: { id: string; icon: LandingIconName; title: string; body: string }[] = [
  { id: "stage", icon: "layers", title: "Money by stage", body: "From Shopify sales to cash in your hands: Bosta COD cash and its COD fee, and Paymob or Kashier payments matched to orders by exact order number only. Gateway amounts are shown as reported and Unverified." },
  { id: "ads", icon: "ads", title: "Ad decisions", body: "Spend and results for every campaign in Meta Ads, TikTok Ads and Google Ads (Beta), with a suggested next step. Metrico never changes your campaigns." },
  { id: "journeys", icon: "journey", title: "Visitor journeys", body: "See where visitors leave your storefront, and on which device, matched to your Shopify orders." },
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
              <IconTile name={card.icon} />
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

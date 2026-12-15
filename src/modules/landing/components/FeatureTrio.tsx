import Link from "next/link";
import { IconTile, type LandingIconName } from "./LandingIcons";

const cards: { id: string; icon: LandingIconName; tone: "green" | "blue" | "purple"; title: string; body: string; href: string }[] = [
  { id: "stage", icon: "layers", tone: "green", title: "Money by stage", body: "From Shopify sales to cash in your hands: Bosta COD cash and its COD fee, and Paymob or Kashier payments matched to orders by exact order number only. Beta, shown as reported and Unverified.", href: "/features" },
  { id: "ads", icon: "ads", tone: "blue", title: "Ad decisions", body: "Spend and results for every campaign in Meta Ads, TikTok Ads and Google Ads (Beta), with a suggested next step. Metrico never changes your campaigns.", href: "/product/product-ad-intelligence" },
  { id: "journeys", icon: "journey", tone: "purple", title: "Visitor journeys", body: "See where visitors leave your storefront, and on which device, matched to your Shopify orders.", href: "/product/stride-pixel" },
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
              <IconTile name={card.icon} tone={card.tone} />
              <h3>{card.title}</h3>
              <p>{card.body}</p>
              <Link className="lp-textlink" href={card.href}>Learn more <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

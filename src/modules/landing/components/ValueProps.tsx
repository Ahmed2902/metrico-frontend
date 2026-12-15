import Link from "next/link";
import { AdsVisual, JourneyVisual, MoneyVisual, StockVisual } from "./FeatureVisuals";

const features = [
  {
    id: "money", label: "Money statement", title: "Every cost in one honest profit.",
    body: "Gross sales to contribution after ads, with the source of each line. A missing cost is Unknown, never quietly zero.",
    href: "/features", link: "Explore the money statement", visual: <MoneyVisual />,
  },
  {
    id: "stock", label: "Stock and restock", title: "Stop paying to advertise what you cannot ship.",
    body: "See days of cover next to your demand, and spot the product that is about to run out while its ads keep spending.",
    href: "/product/inventory-ad-intelligence", link: "Explore stock intelligence", visual: <StockVisual />,
  },
  {
    id: "ads", label: "Ad decisions", title: "Know which campaigns deserve more, and which do not.",
    body: "Spend and results for every campaign in Meta Ads, TikTok Ads and Google Ads (Beta), with a suggested next step. Metrico never changes your campaigns.",
    href: "/product/product-ad-intelligence", link: "Explore ad decisions", visual: <AdsVisual />,
  },
  {
    id: "journeys", label: "Visitor journeys", title: "See where visitors leave, and on which device.",
    body: "The Metrico Pixel turns storefront events into sessions and funnels, matched to your Shopify orders.",
    href: "/product/stride-pixel", link: "Explore visitor journeys", visual: <JourneyVisual />,
  },
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="lp-features" data-track-view="value_props_view" aria-labelledby="outcomes-title">
      <div className="lp-container">
        <header className="lp-section-head" data-reveal>
          <p className="lp-eyebrow">What you get</p>
          <h2 id="outcomes-title">Track the sale. Understand what comes next.</h2>
        </header>
        <div className="lp-feature-list">
          {features.map((f, i) => (
            <article className="lp-feature" data-flip={i % 2 === 1 || undefined} key={f.id} id={`feature-${f.id}`} data-reveal>
              <div className="lp-feature-copy">
                <p className="lp-feature-label">{f.label}</p>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
                <Link href={f.href}>{f.link} <span aria-hidden="true">↗</span></Link>
              </div>
              <div className="lp-feature-visual">{f.visual}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

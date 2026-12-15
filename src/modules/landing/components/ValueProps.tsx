import Link from "next/link";
import { AdsVisual, JourneyVisual, MoneyVisual, StageVisual, StockVisual } from "./FeatureVisuals";

const features = [
  {
    id: "stage", label: "MONEY BY STAGE", title: "Know where the money actually is.", wide: true,
    body: "From Shopify sales to cash in your hands: Bosta COD cash less its COD fee, and Paymob or Kashier payments matched to Shopify orders by exact order number only. Unmatched payments stay unmatched, and gateway fees reduce profit. Beta: amounts are shown as reported and marked Unverified until you have checked them against your own statements.",
    href: "/features", link: "Explore money by stage", visual: <StageVisual />,
  },
  {
    id: "money", label: "MONEY STATEMENT", title: "Every cost in one honest profit.",
    body: "Gross sales to contribution after ads, with the source of each line. A missing cost is Unknown, never quietly zero.",
    href: "/features", link: "Explore the money statement", visual: <MoneyVisual />,
  },
  {
    id: "stock", label: "STOCK AND RESTOCK", title: "Stop paying to advertise what you cannot ship.",
    body: "See days of cover next to your demand, and spot the product that is about to run out while its ads keep spending.",
    href: "/product/inventory-ad-intelligence", link: "Explore stock intelligence", visual: <StockVisual />,
  },
  {
    id: "ads", label: "AD DECISIONS", title: "Know which campaigns deserve more, and which do not.",
    body: "Spend and results for every campaign in Meta Ads, TikTok Ads and Google Ads (Beta), with a suggested next step. Metrico never changes your campaigns.",
    href: "/product/product-ad-intelligence", link: "Explore ad decisions", visual: <AdsVisual />,
  },
  {
    id: "journeys", label: "VISITOR JOURNEYS", title: "See where visitors leave, and on which device.",
    body: "The Metrico Pixel turns storefront events into sessions and funnels, matched to your Shopify orders.",
    href: "/product/stride-pixel", link: "Explore visitor journeys", visual: <JourneyVisual />,
  },
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="lp-features" data-track-view="value_props_view" aria-labelledby="outcomes-title">
      <div className="lp-container">
        <header className="lp-section-head" data-reveal>
          <p className="lp-eyebrow">01 — WHAT YOU GET</p>
          <h2 id="outcomes-title">One profit statement. <em>Five</em> views.</h2>
        </header>
        <div className="lp-feature-list" data-reveal>
          {features.map((f) => (
            <article className="lp-feature" data-wide={"wide" in f && f.wide ? "true" : undefined} key={f.id} id={`feature-${f.id}`}>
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

import Link from "next/link";
const outcomes = [
  { title: "Your best-selling product is running out.", body: "See stock cover beside product demand and paid exposure. Review availability before putting more budget behind it.", link: "/product/inventory-ad-intelligence", label: "Understand stock pressure" },
  { title: "Your ad spend looks good. Your store tells another story.", body: "Compare campaign reporting with Shopify sales, product margins and refunds. Keep each source clear as you review the result.", link: "/product/product-ad-intelligence", label: "Connect products and ads" },
  { title: "People arrive. Where do they leave?", body: "Follow the observed storefront funnel from product views to checkout. Find the step worth investigating before changing your campaigns.", link: "/product/stride-pixel", label: "Explore the customer journey" },
] as const;
export function ValueProps() {
  return (
    <section id="outcomes" className="metrico-outcomes" data-track-view="value_props_view">
      <div className="metrico-public-container">
        <header className="metrico-section-heading">
          <p>See the store behind the numbers</p>
          <h2>More data isn’t the missing piece.<br /><span>Knowing what needs attention is.</span></h2>
        </header>
        <div className="metrico-outcome-grid">
          {outcomes.map((outcome, index) => (
            <article className="metrico-outcome-card" key={outcome.title}>
              <span className="metrico-outline-number" aria-hidden="true">0{index + 1}</span>
              <h3>{outcome.title}</h3><p>{outcome.body}</p>
              <Link href={outcome.link}>{outcome.label} <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

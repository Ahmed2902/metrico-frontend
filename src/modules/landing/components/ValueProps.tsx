import Link from "next/link";

const outcomes = [
  {
    label: "Storefront attribution",
    title: "Understand where your sales begin.",
    body: "Connect observed storefront visits and campaign tags with Shopify orders.",
    href: "/product/stride-pixel",
    link: "Explore tracking",
  },
  {
    label: "Product profitability",
    title: "See what your ads leave behind.",
    body: "Bring sales, refunds, product costs and ad spend together. Know which products deserve more of your budget.",
    href: "/product/product-ad-intelligence",
    link: "Explore product intelligence",
  },
  {
    label: "AI product discovery",
    title: "Check your catalog. Understand identifiable AI traffic.",
    body: "Audit synchronized Shopify product details and review visits from recognized AI assistants when source evidence is available.",
    href: "/product/ai-commerce-readiness",
    link: "Explore AI discovery",
  },
  {
    label: "Inventory & demand",
    title: "Keep your spend in step with your stock.",
    body: "See product demand alongside availability. Spot stock pressure before putting more spend behind a product.",
    href: "/product/inventory-ad-intelligence",
    link: "Explore inventory intelligence",
  },
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="metrico-outcomes" data-track-view="value_props_view" aria-labelledby="outcomes-title">
      <div className="metrico-public-container">
        <header className="metrico-outcomes-heading">
          <p>A clearer view of your business</p>
          <h2 id="outcomes-title">Track the sale.<br /><span>Understand what comes next.</span></h2>
        </header>
        <div className="metrico-feature-grid">
          {outcomes.map((outcome) => (
            <article className="metrico-feature" key={outcome.href}>
              <p className="metrico-feature-label">{outcome.label}</p>
              <h3>{outcome.title}</h3>
              <p>{outcome.body}</p>
              <Link href={outcome.href}>{outcome.link} <span aria-hidden="true">↗</span></Link>
            </article>
          ))}
        </div>
        <div className="metrico-outcomes-more">
          <p>See where shoppers leave, too.</p>
          <Link href="/product/stride-pixel">Explore the customer journey <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </section>
  );
}

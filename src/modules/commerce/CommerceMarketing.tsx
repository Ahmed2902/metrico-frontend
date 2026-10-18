import Link from "next/link";
import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { PricingSection } from "@/modules/landing/components/PricingSection";
import "./commerce-marketing.css";

export const commerceFeatures = [
  {
    name: "Understand a sales drop",
    detail:
      "See which products account for a change, with units, realized prices, discounts and refunds in view.",
    number: "01",
  },
  {
    name: "Catch the missing sizes",
    detail:
      "Find leading variants with no available stock, even when the product still looks well stocked overall.",
    number: "02",
  },
  {
    name: "Investigate refund pressure",
    detail:
      "Compare sale cohorts with the same time for refunds to appear. Drill into product evidence before assuming a cause.",
    number: "03",
  },
  {
    name: "Watch discount dependency",
    detail:
      "Understand when sales rely on deeper discounts. Review allocated discounts and realized revenue per unit.",
    number: "04",
  },
  {
    name: "Find a useful pairing",
    detail:
      "Spot products bought together often enough to suggest a bundle experiment. Tiny samples stay out of the feed.",
    number: "05",
  },
  {
    name: "Watch stock movement",
    detail:
      "Review short stock runway and slow-moving variants using observed sales and tracked Shopify inventory.",
    number: "06",
  },
];
export function CommerceMarketing({
  heading = "Know what changed.\nFind your next move.",
  intro = "Automatic intelligence for your Shopify store. Metrico connects the details across sales, refunds and inventory, so you can see what deserves attention.",
}: {
  heading?: string;
  intro?: string;
}) {
  return (
    <main className="public-site commerce-marketing">
      <LandingNav />
      <section className="cm-hero">
        <div>
          <span className="cm-label">Built around your Shopify store</span>
          <h1>
            {heading.split("\n").map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </h1>
          <p>{intro}</p>
          <div className="cm-actions">
            <Link href="/install" className="cm-primary">
              Install on Shopify ↗
            </Link>
            <Link href="/features">Explore the product →</Link>
          </div>
          <small>
            No spreadsheets. No supplier setup. No advertising accounts.
          </small>
        </div>
        <aside
          className="cm-evidence"
          aria-label="Illustrative Metrico finding"
        >
          <div className="cm-evidence-head">
            <span>Metrico / Needs attention</span>
            <span>Illustrative example</span>
          </div>
          <span className="cm-example-tag">Variant availability</span>
          <h2>
            The product is in stock.
            <br />
            Its best sizes aren’t.
          </h2>
          <p>
            Medium and Large represented 68% of observed unit sales. Both now
            have no available tracked stock.
          </p>
          <dl>
            <div>
              <dt>Medium</dt>
              <dd>0 available</dd>
            </div>
            <div>
              <dt>Large</dt>
              <dd>0 available</dd>
            </div>
            <div>
              <dt>Other variants</dt>
              <dd>42 available</dd>
            </div>
          </dl>
          <footer>Next check: review variant availability in Shopify.</footer>
        </aside>
      </section>
      <section id="product" className="cm-features">
        <header>
          <span className="cm-label">The details belong together</span>
          <h2>
            A clearer picture.
            <br />A shorter list of next steps.
          </h2>
          <p>
            Connect once. Metrico reads the Shopify records you already maintain
            and surfaces specific observations with supporting evidence.
          </p>
        </header>
        <div className="cm-feature-grid">
          {commerceFeatures.map((f) => (
            <article key={f.number}>
              <span>{f.number}</span>
              <h3>{f.name}</h3>
              <p>{f.detail}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="cm-workflow">
        <div>
          <span className="cm-label">
            An operating habit, without the setup
          </span>
          <h2>
            Your store changes.
            <br />
            Metrico keeps looking.
          </h2>
        </div>
        <ol>
          <li>
            <strong>Install & synchronize</strong>
            <p>
              Approve Shopify access. Orders, refunds, products and tracked
              inventory synchronize automatically.
            </p>
          </li>
          <li>
            <strong>Review what deserves attention</strong>
            <p>
              See the affected products, comparison window, observed numbers and
              any gaps in the evidence.
            </p>
          </li>
          <li>
            <strong>Keep the context</strong>
            <p>
              Review findings, open your weekly brief, or ask through a
              compatible read-only MCP client.
            </p>
          </li>
        </ol>
      </section>
      <PricingSection />
      <section className="cm-faq">
        <h2>A few practical questions.</h2>
        <div>
          <article>
            <h3>Do I need to enter costs or supplier information?</h3>
            <p>
              No. The core product uses Shopify orders, products and inventory.
              It does not promise true profit or supplier-aware reorder
              quantities.
            </p>
          </article>
          <article>
            <h3>Does Metrico connect to advertising platforms?</h3>
            <p>
              No. Core analysis uses Shopify. An optional automation receiver can
              accept Meta reports through Make. Metrico does not connect directly
              to advertising accounts or send conversion events.
            </p>
          </article>
          <article>
            <h3>Will every store get findings immediately?</h3>
            <p>
              No. Synchronization must finish, and some analyses need enough
              sales or observation history. Metrico shows those limits instead
              of inventing an answer.
            </p>
          </article>
          <article>
            <h3>Does it change my products or prices?</h3>
            <p>
              Findings and MCP are read-only advice. You review the evidence and
              decide which actions to take in Shopify.
            </p>
          </article>
        </div>
      </section>
      <LandingFooter />
    </main>
  );
}

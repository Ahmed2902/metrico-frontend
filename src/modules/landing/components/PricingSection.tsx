import "./pricing.css";
import Link from "next/link";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { TrackedLink } from "./TrackedLink";

const plans = [
  {
    name: "Essentials",
    price: STRIDE_PRICING.essentials,
    description:
      "Automatic Shopify commerce intelligence for your daily review.",
    summary:
      "Sales, availability, refunds, discounts and product opportunities from the records you already maintain.",
    highlights: [
      "One Shopify store",
      "All six core commerce analyses",
      "Automatic findings and weekly briefs",
      "Session Explorer and read-only MCP",
    ],
  },
  {
    name: "Pro",
    price: STRIDE_PRICING.pro,
    description:
      "Commerce intelligence with deeper first-party visitor exploration.",
    summary:
      "The core analyses plus the existing multi-session Visitor Journeys and first-party path exploration.",
    highlights: [
      "Everything in Essentials",
      "Multi-session Visitor Journeys",
      "First-party attribution paths",
      "Read-only MCP access",
    ],
  },
] as const;
const comparisonRows = [
  ["Shopify stores", "1", "1"],
  ["Core commerce analyses", "All six", "All six"],
  ["Automatic findings", "Included", "Included"],
  ["Weekly briefs", "Included", "Included"],
  ["Session Explorer", "Included", "Included"],
  ["Read-only MCP", "Included", "Included"],
  ["Multi-session Visitor Journeys", "—", "Included"],
  ["First-party attribution paths", "—", "Included"],
] as const;

export function PricingSection({
  standalone = false,
}: { standalone?: boolean } = {}) {
  const Heading = standalone ? "h1" : "h2";
  return (
    <section
      id="pricing"
      className="metrico-pricing"
      data-track-view="pricing_view"
    >
      <div className="metrico-pricing-container">
        <header className="metrico-pricing-heading">
          <Heading>Two plans. Same product philosophy.</Heading>
          <p>
            Start with automatic commerce analysis. Shopify handles app billing.
          </p>
          <span className="metrico-pricing-trial">
            Eligible stores get a {STRIDE_PRICING.trialDays}-day trial with
            Pro-equivalent access, confirmed by Shopify.
          </span>
          {!standalone ? (
            <Link href="/pricing">
              See the full pricing page <span aria-hidden="true">↗</span>
            </Link>
          ) : null}
        </header>

        <div className="metrico-plan-grid">
          {plans.map((plan) => {
            const featured = plan.name === "Pro";
            return (
              <article
                className={`metrico-plan${featured ? " metrico-plan-pro" : ""}`}
                key={plan.name}
              >
                <header className="metrico-plan-heading">
                  <h3>{plan.name}</h3>
                  <span>
                    {featured
                      ? "For deeper exploration"
                      : "For daily operations"}
                  </span>
                </header>
                <div className="metrico-plan-price">
                  <strong>{plan.price}</strong>
                  <span>
                    USD<span>per 30 days</span>
                  </span>
                </div>
                <p className="metrico-plan-description">{plan.description}</p>
                <p className="metrico-plan-summary">{plan.summary}</p>
                <ul className="metrico-plan-features">
                  {plan.highlights.map((feature) => (
                    <li key={feature}>
                      <svg
                        viewBox="0 0 16 16"
                        width="16"
                        height="16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m3 8 3 3 7-7"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <TrackedLink
                  href="/install"
                  className="metrico-plan-cta"
                  event="pricing_cta_click"
                  properties={{ plan: plan.name.toLowerCase() }}
                >
                  Explore plans in Shopify <span aria-hidden="true">↗</span>
                </TrackedLink>
              </article>
            );
          })}
        </div>

        <div className="metrico-comparison">
          <header className="metrico-comparison-heading">
            <div>
              <h3>Compare features</h3>
              <p>The same foundation. More depth with Pro.</p>
            </div>
            <span>All plans use Shopify app billing.</span>
          </header>
          <table className="metrico-comparison-table">
            <caption className="sr-only">
              Metrico Essentials and Pro feature comparison
            </caption>
            <colgroup>
              <col className="metrico-comparison-label" />
              <col />
              <col className="metrico-comparison-pro" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Essentials</th>
                <th scope="col">Pro</th>
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map(([feature, essentials, pro], index) => (
                <tr
                  className={
                    index === 0 || index === 6 || index === 8 || index === 11
                      ? "metrico-comparison-group"
                      : undefined
                  }
                  key={feature}
                >
                  <th scope="row">{feature}</th>
                  <td>
                    {essentials === "—" ? (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">Not included</span>
                      </>
                    ) : (
                      essentials
                    )}
                  </td>
                  <td>{pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <footer className="metrico-comparison-footer">
            <p>
              All core commerce analyses use synchronized Shopify records.
              Individual findings depend on sufficient history, freshness and
              sample size.
            </p>
            <TrackedLink
              href="/install"
              className="metrico-comparison-cta"
              event="pricing_cta_click"
              properties={{ plan: "comparison" }}
            >
              Explore plans in Shopify <span aria-hidden="true">↗</span>
            </TrackedLink>
          </footer>
        </div>
      </div>
    </section>
  );
}

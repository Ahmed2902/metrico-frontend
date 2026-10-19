import { LandingNav } from "@/modules/landing/components/LandingNav";
import { LandingFooter } from "@/modules/landing/components/LandingFooter";
import { buildPublicMetadata } from "@/modules/marketing-site/seo";
import "@/modules/commerce/commerce-marketing.css";
export const metadata = buildPublicMetadata({
  title: "Metrico documentation",
  description:
    "Installation, automatic Shopify analyses, metric definitions and data-readiness limits.",
  path: "/docs",
});
export default function Page() {
  return (
    <main className="commerce-marketing">
      <LandingNav />
      <article className="cm-features">
        <span className="cm-label">Metrico documentation</span>
        <h1>From installation to useful evidence.</h1>
        <section>
          <h2>Install through Shopify</h2>
          <p>
            Open the app listing, install Metrico, approve the required Shopify
            permissions and choose a plan if prompted. Synchronization begins
            automatically. No advertising accounts, spreadsheet imports, costs
            or supplier details are required for the core analyses.
          </p>
        </section>
        <section>
          <h2>What the six analyses use</h2>
          <p>
            Sales changes and discount dependency use paid Shopify order line
            items. Variant availability and stock runway use tracked inventory
            at online-fulfilling locations. Refund pressure compares sale
            cohorts with equal 30-day follow-up. Basket opportunities use
            distinct products in qualifying orders and require sufficient sample
            size and association strength.
          </p>
        </section>
        <section>
          <h2>What the numbers mean</h2>
          <p>
            Net product sales are gross product sales less allocated discounts
            and product refunds, excluding shipping and tax. Refunds in a
            sale-cohort view are attached to the original order. Late refunds
            can update earlier periods. Comparisons use completed days in the
            store timezone. Unpaid and test orders are not counted as paid
            product sales.
          </p>
        </section>
        <section>
          <h2>Readiness is automatic</h2>
          <p>
            Incomplete synchronization, stale inventory and insufficient
            observations are reported explicitly. No sales does not mean no
            demand when history is missing. Inventory history starts with
            observations collected by Metrico; the app does not invent past
            stock levels. A 90-day order-access window is needed for mature
            refund-cohort comparisons.
          </p>
        </section>
        <section>
          <h2>Review findings and weekly briefs</h2>
          <p>
            Findings show the affected product, supporting values, limitations
            and suggested next check. Mark a finding reviewed, dismissed or
            resolved. Weekly briefs are stored with their evaluation period and
            evidence. These are decision-support tools; they do not change
            products, prices or inventory.
          </p>
        </section>
        <section>
          <h2>Read-only MCP</h2>
          <p>
            Use the connection instructions inside Metrico’s Developer page to
            connect a compatible client. Refresh the tool list after an update.
            The snapshot, sales, inventory, refund, discount, basket and brief
            tools use the same calculations as the app. Advertising tools are
            retired.
          </p>
        </section>
        <section>
          <h2>Limits</h2>
          <p>
            Metrico does not calculate true profit without complete costs, infer
            supplier lead times, guarantee demand or prove why a sale changed.
            Stock runway is a scenario at recent observed sales rates. Basket
            associations are suggestions for experiments, not promises of extra
            revenue.
          </p>
        </section>
      </article>
      <LandingFooter />
    </main>
  );
}

import Link from "next/link";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { TrackedLink } from "./TrackedLink";

const plans = [
  {
    name: "Essentials",
    price: STRIDE_PRICING.essentials,
    description: "For a Shopify brand reviewing one supported paid-media channel.",
    summary: "Everything you need to connect Shopify, one paid channel, and first-party storefront evidence.",
    highlights: [
      "1 Shopify store + 1 supported ad channel",
      "Campaign, creative, Product × Ads, and inventory context",
      "Metrico Pixel + Session Explorer",
      "Up to 10 current recommendations",
    ],
  },
  {
    name: "Pro",
    price: STRIDE_PRICING.pro,
    description: "For brands working across multiple supported paid channels and deeper first-party analysis.",
    summary: "The full cross-channel decision layer with deeper visitor and attribution workflows.",
    highlights: [
      "All supported ad channels",
      "Cross-channel paid-media intelligence",
      "Visitor Journeys + Advanced Attribution Paths",
      "Up to 50 current recommendations",
    ],
  },
] as const;

const comparisonRows = [
  ["Shopify stores", "1", "1"],
  ["Supported ad channels", "1", "All supported"],
  ["Campaign intelligence", "Included", "Included"],
  ["Supported creative intelligence", "Included", "Included"],
  ["Product × Ads", "Included", "Included"],
  ["Inventory context", "Included", "Included"],
  ["Metrico Pixel", "Included", "Included"],
  ["Session Explorer", "Included", "Included"],
  ["Cross-channel paid-media intelligence", "—", "Included"],
  ["Visitor Journeys", "—", "Included"],
  ["Advanced Attribution Paths", "—", "Included"],
  ["Current recommendations", "Up to 10", "Up to 50"],
  ["Read-only MCP", "Included", "Included"],
  ["Server-side purchase delivery", "Selected paid channel", "Configured multi-channel"],
] as const;

export function PricingSection({ standalone = false }: { standalone?: boolean } = {}) {
  const Heading = standalone ? "h1" : "h2";
  return (
    <section id="pricing" className="bg-white px-5 py-32 text-[#24282d] sm:px-6 md:py-40 lg:py-48" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-end lg:gap-20">
          <div>
            <Heading className="max-w-3xl text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl">Two plans. Same product philosophy.</Heading>
          </div>
          <div className="max-w-xl lg:justify-self-end">
            <p className="text-lg leading-8 text-[#686c74]">Eligible stores can start a {STRIDE_PRICING.trialDays}-day trial confirmed by Shopify, with Pro-equivalent access. Shopify handles app billing. Pick the plan based on how many paid channels and first-party workflows you need.</p>
            <Link className="mt-5 inline-flex text-sm font-semibold text-[#555a64] underline decoration-[#b8bbc1] underline-offset-4 transition-colors hover:text-[#24282d]" href="/pricing">See the full pricing page</Link>
          </div>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-2">
          {plans.map((plan) => {
            const featured = plan.name === "Pro";
            return (
              <article
                className={`relative overflow-hidden rounded-[28px] border p-7 sm:p-9 ${featured ? "border-[#1e2026] bg-[#15171c] text-white shadow-[0_28px_80px_rgba(17,18,22,0.15)]" : "border-[#dcdee2] bg-[#fbfbfa] text-[#24282d] shadow-[0_18px_55px_rgba(17,18,22,0.05)]"}`}
                key={plan.name}
              >
                {featured ? <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-[#355cde]/18 blur-3xl" aria-hidden="true" /> : null}

                <div className="relative flex h-full flex-col">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-2xl font-semibold tracking-[-0.03em]">{plan.name}</h3>
                    {featured ? <span className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#c9d0f8]">Best for multi-channel</span> : <span className="text-xs font-semibold text-[#7e828a]">For focused teams</span>}
                  </div>

                  <div className="mt-8 flex items-end gap-2">
                    <strong className="text-6xl font-semibold tracking-[-0.055em]">{plan.price}</strong>
                    <span className={`pb-2 text-sm ${featured ? "text-white/42" : "text-[#8a8e95]"}`}>USD / 30 days</span>
                  </div>

                  <p className={`mt-5 max-w-md text-base leading-7 ${featured ? "text-white/58" : "text-[#676b73]"}`}>{plan.description}</p>
                  <p className={`mt-7 max-w-lg border-t pt-6 text-sm leading-6 ${featured ? "border-white/10 text-white/72" : "border-[#e1e3e6] text-[#4f535b]"}`}>{plan.summary}</p>

                  <ul className="mt-7 space-y-0">
                    {plan.highlights.map((feature) => (
                      <li className={`grid grid-cols-[12px_1fr] gap-3 border-t py-3.5 text-sm leading-6 first:border-t-0 ${featured ? "border-white/8 text-white/70" : "border-[#e8e9eb] text-[#4f535b]"}`} key={feature}>
                        <span className={`mt-2 h-1.5 w-1.5 rounded-full ${featured ? "bg-[#91a1ec]" : "bg-[#355cde]"}`} aria-hidden="true" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <TrackedLink
                    href="/install"
                    className={featured ? "mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 text-sm font-semibold !text-[#15171c] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f0f1f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91a1ec] focus-visible:ring-offset-2 focus-visible:ring-offset-[#15171c]" : "mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-[#24282d] px-6 text-sm font-semibold !text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#27292f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2"}
                    event="pricing_cta_click"
                    properties={{ plan: plan.name.toLowerCase() }}
                  >
                    Explore plans in Shopify
                  </TrackedLink>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-24">
          <div className="grid gap-6 border-b border-black/[0.1] pb-8 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <h3 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Compare features</h3>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[#686c74]">The cards explain who each plan is for. This table shows the exact differences.</p>
            </div>
            <span className="text-sm text-[#8a8e95]">All plans use Shopify app billing.</span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-[760px] w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-black/[0.1]">
                  <th className="w-[46%] px-0 py-5 text-xs font-semibold uppercase tracking-[0.1em] text-[#8d9096]">Feature</th>
                  <th className="w-[27%] px-5 py-5 text-sm font-semibold">Essentials</th>
                  <th className="w-[27%] px-5 py-5 text-sm font-semibold">Pro</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map(([feature, essentials, pro]) => (
                  <tr className="border-b border-[#ececef]" key={feature}>
                    <th scope="row" className="px-0 py-4 text-sm font-medium text-[#30333a]">{feature}</th>
                    <td className={`px-5 py-4 text-sm ${essentials === "—" ? "text-[#b0b3b8]" : "text-[#5d6168]"}`}>{essentials}</td>
                    <td className="px-5 py-4 text-sm font-medium text-[#30333a]">{pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex flex-col gap-4 border-t border-black/[0.1] pt-7 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-sm leading-6 text-[#747880]">Configured server-side purchase delivery depends on the supported paid channels you connect. Metrico only presents capabilities that are available for the connected provider and current plan.</p>
            <TrackedLink
              href="/install"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#24282d] px-5 text-sm font-semibold !text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#27292f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2"
              event="pricing_cta_click"
              properties={{ plan: "comparison" }}
            >
              Explore plans in Shopify
            </TrackedLink>
          </div>
        </div>
      </div>
    </section>
  );
}


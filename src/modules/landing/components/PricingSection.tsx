import { STRIDE_PRICING } from "@/shared/config/pricing";
import { TrackedLink } from "./TrackedLink";
import { Pill } from "./LandingPrimitives";

const plans = [
  {
    name: "Essentials",
    price: `${STRIDE_PRICING.essentials}`,
    note: "For a Shopify brand that wants the complete Stride decision layer around one paid-media channel.",
    featured: false,
    features: [
      "1 Shopify store",
      "1 supported ad channel — Meta, TikTok, or Google Ads",
      "Shopify commerce, product, customer, and inventory analytics",
      "Campaign + supported creative intelligence",
      "Product × Ads + inventory-aware intelligence",
      "Stride Pixel + funnel analytics + Session Explorer",
      "Server-side purchase conversions for the selected ad channel",
      "10 current recommendations",
      "Read-only Stride MCP access",
    ],
  },
  {
    name: "Pro",
    price: `${STRIDE_PRICING.pro}`,
    note: "For growing brands using multiple paid channels and needing deeper first-party attribution and journey analysis.",
    featured: true,
    features: [
      "Everything in Essentials",
      "All supported ad channels",
      "Cross-channel paid-media intelligence",
      "Multi-session Visitor Journeys",
      "Advanced Attribution Paths and mapping evidence",
      "Server-side purchase conversions across configured channels",
      "50 current recommendations",
      "Deeper cross-source investigation through Stride + MCP",
    ],
  },
] as const;

const comparison = [
  ["Shopify commerce, products, orders, inventory", "Included", "Included"],
  ["Paid-media channels", "1 supported channel", "All supported channels"],
  ["Campaign + supported creative intelligence", "Included", "Included"],
  ["Product × Ads + inventory-aware intelligence", "Included", "Included"],
  ["Stride Pixel + funnel analytics", "Included", "Included"],
  ["Session Explorer", "Included", "Included"],
  ["Visitor Journeys", "—", "Included"],
  ["Advanced Attribution Paths", "—", "Included"],
  ["Server-side purchase conversions", "Selected channel", "Configured channels"],
  ["Current recommendations", "10", "50"],
  ["Read-only MCP", "Included", "Included"],
] as const;

const darkText = { color: "#09090b" } as const;

export function PricingSection() {
  return (
    <section id="pricing" className="bg-[#09090b] py-24 text-white md:py-32" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
          <div>
            <Pill className="mb-6">14-day Pro trial</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[76px] lg:leading-[0.95]">Start with everything. Pay for the complexity you actually need.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Eligible stores receive 14 days of Pro access after approving a plan in Shopify. Essentials is a complete one-channel product; Pro is for brands that need multi-channel intelligence, visitor journeys, and advanced attribution.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {plans.map((plan) => (
              <article key={plan.name} className={`flex flex-col rounded-[32px] border p-7 md:p-9 ${plan.featured ? "border-[#567565]/30 bg-[#00372e]" : "border-white/10 bg-white/[0.04]"}`}>
                <div className="flex items-center justify-between gap-4"><h3 className="text-3xl font-semibold">{plan.name}</h3>{plan.featured ? <Pill tone="green">Multi-channel</Pill> : <Pill>One channel</Pill>}</div>
                <div className="mt-8"><strong className="text-6xl font-bold tracking-[-0.06em]">{plan.price}</strong><span className="ml-2 text-sm text-white/50">/ month</span></div>
                <p className="mt-5 min-h-[78px] text-base leading-relaxed text-white/65">{plan.note}</p>
                <ul className="mt-8 space-y-4 border-t border-white/10 pt-7">
                  {plan.features.map((feature) => <li key={feature} className="flex gap-3 text-sm text-white/75"><span className="mt-0.5 text-[#8fa89d]">✓</span><span>{feature}</span></li>)}
                </ul>
                <TrackedLink href="/install" className="mt-9 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100" style={darkText} event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>
                  <span style={darkText}>Start 14-day Pro trial</span><span style={darkText} aria-hidden="true">↗</span>
                </TrackedLink>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-16 overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.025]">
          <div className="grid grid-cols-[1.5fr_.75fr_.75fr] border-b border-white/10 px-5 py-4 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500 md:px-7"><span>Capability</span><span>Essentials</span><span>Pro</span></div>
          {comparison.map(([capability, essentials, pro]) => <div key={capability} className="grid grid-cols-[1.5fr_.75fr_.75fr] gap-3 border-b border-white/[0.07] px-5 py-4 text-sm last:border-b-0 md:px-7"><span className="font-medium text-zinc-200">{capability}</span><span className="text-zinc-400">{essentials}</span><span className="text-zinc-300">{pro}</span></div>)}
        </div>

        <p className="mt-8 max-w-4xl text-sm leading-relaxed text-zinc-500">Both launch plans cover one Shopify store. Advertising capabilities depend on the providers Stride has enabled for your deployment and the evidence each provider exposes; unsupported provider parity is never fabricated. Plan changes and app charges are managed through Shopify App Pricing. Trial eligibility, taxes and the exact charge are confirmed by Shopify before approval.</p>
      </div>
    </section>
  );
}

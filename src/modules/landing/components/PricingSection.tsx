import { TrackedLink } from "./TrackedLink";
import { Pill } from "./LandingPrimitives";

const plans = [
  {
    name: "Starter",
    price: "$49",
    note: "For growing Shopify stores that want clearer decisions before adding more spend.",
    featured: false,
    features: ["1 Shopify store", "1 Meta ad account", "Inventory + sales visibility", "Product-to-ad mapping", "Forecasting + stock risk", "Campaign + creative decisions", "Explainable recommendations"],
  },
  {
    name: "Growth",
    price: "$149",
    note: "For teams scaling larger catalogs, more channels, and more paid acquisition complexity.",
    featured: true,
    features: ["Everything in Starter", "Up to 3 Shopify stores", "Multiple ad accounts", "Longer history + higher limits", "More frequent intelligence refresh", "Cross-product budget views", "Team access + priority support"],
  },
] as const;

const darkText = { color: "#09090b" } as const;

export function PricingSection() {
  return (
    <section id="pricing" className="bg-[#09090b] py-24 text-white md:py-32" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
          <div>
            <Pill className="mb-6">Pricing</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[76px] lg:leading-[0.95]">Start simple. Grow when you need more.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Both plans include the core Northstar experience. Growth expands how much business you can run through it — not whether you get the useful part.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {plans.map((plan) => (
              <article key={plan.name} className={`flex flex-col rounded-[32px] border p-7 md:p-9 ${plan.featured ? "border-[#95bf47]/25 bg-[#004c3f]" : "border-white/10 bg-white/[0.04]"}`}>
                <div className="flex items-center justify-between gap-4"><h3 className="text-3xl font-semibold">{plan.name}</h3>{plan.featured ? <span className="rounded-full border border-[#95bf47]/25 bg-[#95bf47]/10 px-3 py-1.5 text-xs font-semibold text-[#d4e9a8]">Best for scaling</span> : <Pill>Start here</Pill>}</div>
                <div className="mt-8"><strong className="text-6xl font-bold tracking-[-0.06em]">{plan.price}</strong><span className="ml-2 text-sm text-white/50">/ month</span></div>
                <p className="mt-5 min-h-[78px] text-base leading-relaxed text-white/65">{plan.note}</p>
                <ul className="mt-8 space-y-4 border-t border-white/10 pt-7">
                  {plan.features.map((feature) => <li key={feature} className="flex gap-3 text-sm text-white/75"><span className="mt-0.5 text-[#cde5a1]">✓</span><span>{feature}</span></li>)}
                </ul>
                <TrackedLink
                  href="/signup"
                  className="mt-9 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
                  style={darkText}
                  event="pricing_cta_click"
                  properties={{ plan: plan.name.toLowerCase() }}
                >
                  <span style={darkText}>Get started</span><span style={darkText} aria-hidden="true">↗</span>
                </TrackedLink>
              </article>
            ))}
          </div>
        </div>

        <p className="mt-10 text-sm leading-relaxed text-zinc-600">TikTok capabilities become available in each plan as the production integration rolls out. Billing, limits, and entitlements must match these public plan promises before paid launch.</p>
      </div>
    </section>
  );
}

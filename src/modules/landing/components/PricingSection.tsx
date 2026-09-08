import { TrackedLink } from "./TrackedLink";
import { Pill } from "./LandingPrimitives";

const plans = [
  {
    name: "Essentials",
    price: "$49",
    note: "For one Shopify brand that wants a focused decision layer around one paid acquisition channel.",
    featured: false,
    features: [
      "1 Shopify store",
      "1 ad channel — Meta or TikTok",
      "Shopify commerce + product analytics",
      "Campaign + creative evidence",
      "Stride Pixel behavioral analytics",
      "Session Explorer + session detail",
      "Product × Ads mapping and evidence",
      "Top 10 current recommendations",
      "Source + exact-ad attribution where available",
    ],
  },
  {
    name: "Pro",
    price: "$99",
    note: "For brands running multiple paid channels and needing the complete cross-session investigation workspace.",
    featured: true,
    features: [
      "Everything in Essentials",
      "All supported ad channels",
      "Up to 50 current recommendations",
      "Multi-session Visitor Journeys",
      "Attribution Paths",
      "Pixel-assisted Product × Ads mapping evidence",
      "Deeper cross-channel investigation views",
      "Future paid-channel integrations as they become supported",
    ],
  },
] as const;

const darkText = { color: "#09090b" } as const;

export function PricingSection() {
  return (
    <section id="pricing" className="bg-[#09090b] py-24 text-white md:py-32" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
          <div>
            <Pill className="mb-6">14-day Pro trial</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[76px] lg:leading-[0.95]">Use the full product first. Choose the depth you need after.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Every new store starts with 14 days of Pro access. Connect Shopify, test every supported paid channel, inspect sessions, journeys and recommendations, then choose Essentials or Pro.</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {plans.map((plan) => (
              <article key={plan.name} className={`flex flex-col rounded-[32px] border p-7 md:p-9 ${plan.featured ? "border-[#567565]/30 bg-[#00372e]" : "border-white/10 bg-white/[0.04]"}`}>
                <div className="flex items-center justify-between gap-4"><h3 className="text-3xl font-semibold">{plan.name}</h3>{plan.featured ? <Pill tone="green">Full workspace</Pill> : <Pill>Focused setup</Pill>}</div>
                <div className="mt-8"><strong className="text-6xl font-bold tracking-[-0.06em]">{plan.price}</strong><span className="ml-2 text-sm text-white/50">/ month</span></div>
                <p className="mt-5 min-h-[78px] text-base leading-relaxed text-white/65">{plan.note}</p>
                <ul className="mt-8 space-y-4 border-t border-white/10 pt-7">
                  {plan.features.map((feature) => <li key={feature} className="flex gap-3 text-sm text-white/75"><span className="mt-0.5 text-[#8fa89d]">✓</span><span>{feature}</span></li>)}
                </ul>
                <TrackedLink href="/signup" className="mt-9 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100" style={darkText} event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>
                  <span style={darkText}>Start 14-day Pro trial</span><span style={darkText} aria-hidden="true">↗</span>
                </TrackedLink>
              </article>
            ))}
          </div>
        </div>

        <p className="mt-10 text-sm leading-relaxed text-zinc-500">Both plans support one Shopify store in V1. Essentials keeps one paid channel and the raw session evidence browser; Pro unlocks every supported paid channel plus cross-session journeys and advanced attribution investigation.</p>
      </div>
    </section>
  );
}

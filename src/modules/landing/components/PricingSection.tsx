import { STRIDE_PRICING } from "@/shared/config/pricing";
import { TrackedLink } from "./TrackedLink";

const plans = [
  {
    name: "Essentials",
    price: STRIDE_PRICING.essentials,
    description: "For a Shopify brand reviewing one supported paid-media channel.",
    features: ["1 Shopify store", "1 supported ad channel", "Campaign + supported creative intelligence", "Product × Ads and inventory context", "Stride Pixel and Session Explorer", "Up to 10 current recommendations", "Read-only MCP access", "Configured server-side purchase delivery for the selected paid channel"],
  },
  {
    name: "Pro",
    price: STRIDE_PRICING.pro,
    description: "For brands working across multiple supported paid channels and deeper first-party analysis.",
    features: ["Everything in Essentials", "All supported ad channels", "Cross-channel paid-media intelligence", "Visitor Journeys", "Advanced Attribution Paths", "Up to 50 current recommendations", "Configured multi-channel server-side purchase delivery"],
  },
] as const;

const comparison = [
  ["Shopify commerce and inventory", "Included", "Included"],
  ["Supported paid-media channels", "1", "All"],
  ["Campaign + supported creative intelligence", "Included", "Included"],
  ["Product × Ads", "Included", "Included"],
  ["Stride Pixel + Session Explorer", "Included", "Included"],
  ["Server-side purchase delivery", "Selected paid channel", "Configured supported channels"],
  ["Visitor Journeys", "—", "Included"],
  ["Advanced Attribution Paths", "—", "Included"],
  ["Current recommendations", "10", "50"],
  ["Read-only MCP", "Included", "Included"],
] as const;

export function PricingSection() {
  return (
    <section id="pricing" className="border-t border-[#e4e5e7] bg-[#fafaf8] py-20 text-[#17181b] md:py-24" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#536fd7]">Pricing</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">Start with Pro. Keep the plan that fits how you advertise.</h2>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#5f636a]">New stores start with a {STRIDE_PRICING.trialDays}-day Pro trial. Billing for the Shopify app is handled through Shopify; provider features still depend on the integrations enabled and connected for your store.</p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {plans.map((plan) => (
            <article className="flex flex-col rounded-[18px] border border-[#dfe1e5] bg-white p-7 shadow-[0_10px_30px_rgba(23,24,27,0.04)] md:p-8" key={plan.name}>
              <h3 className="text-2xl font-semibold tracking-[-0.025em]">{plan.name}</h3>
              <div className="mt-5"><strong className="text-5xl font-semibold tracking-[-0.045em]">{plan.price}</strong><span className="ml-2 text-sm text-[#777b82]">/ month</span></div>
              <p className="mt-4 min-h-[56px] text-base leading-7 text-[#5f636a]">{plan.description}</p>
              <ul className="mt-6 space-y-3 border-t border-[#e7e8ea] pt-6">
                {plan.features.map((feature) => <li className="flex gap-3 text-sm leading-6 text-[#4b4f56]" key={feature}><span className="mt-[1px] text-[#536fd7]" aria-hidden="true">✓</span><span>{feature}</span></li>)}
              </ul>
              <TrackedLink href="/install" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#17181b] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#2d2f34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-2" event="pricing_cta_click" properties={{ plan: plan.name.toLowerCase() }}>Start {STRIDE_PRICING.trialDays}-day Pro trial</TrackedLink>
            </article>
          ))}
        </div>

        <div className="mt-10 overflow-x-auto rounded-[16px] border border-[#dfe1e5] bg-white">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[1.5fr_.75fr_.75fr] border-b border-[#e7e8ea] bg-[#fbfbfc] px-6 py-4 text-xs font-semibold text-[#777b82]"><span>Capability</span><span>Essentials</span><span>Pro</span></div>
            {comparison.map(([capability, essentials, pro]) => <div className="grid grid-cols-[1.5fr_.75fr_.75fr] gap-3 border-b border-[#eeeeef] px-6 py-4 text-sm last:border-b-0" key={capability}><span className="font-medium text-[#202226]">{capability}</span><span className="text-[#5f636a]">{essentials}</span><span className="text-[#4b4f56]">{pro}</span></div>)}
          </div>
        </div>
      </div>
    </section>
  );
}

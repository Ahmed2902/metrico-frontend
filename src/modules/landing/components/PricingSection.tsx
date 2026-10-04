import Link from "next/link";
import { STRIDE_PRICING } from "@/shared/config/pricing";
import { TrackedLink } from "./TrackedLink";

const plans = [
  {
    name: "Essentials",
    price: STRIDE_PRICING.essentials,
    description: "For a Shopify brand reviewing one supported paid-media channel.",
    features: [
      "1 Shopify store",
      "1 supported ad channel",
      "Campaign + supported creative intelligence",
      "Product × Ads and inventory context",
      "Stride Pixel + Session Explorer",
      "Up to 10 current recommendations",
      "Configured server-side purchase delivery for the selected paid channel",
    ],
  },
  {
    name: "Pro",
    price: STRIDE_PRICING.pro,
    description: "For brands working across multiple supported paid channels and deeper first-party analysis.",
    features: [
      "Everything in Essentials",
      "All supported ad channels",
      "Cross-channel paid-media intelligence",
      "Visitor Journeys",
      "Advanced Attribution Paths",
      "Up to 50 current recommendations",
      "Configured multi-channel server-side purchase delivery",
    ],
  },
] as const;

export function PricingSection() {
  return (
    <section id="pricing" className="bg-white px-5 py-32 text-[#111216] sm:px-6 md:py-40 lg:py-48" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-end lg:gap-20">
          <div>
            <h2 className="max-w-3xl text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl">Two plans. Same product philosophy.</h2>
          </div>
          <div className="max-w-xl lg:justify-self-end">
            <p className="text-lg leading-8 text-[#686c74]">Every new store starts with a {STRIDE_PRICING.trialDays}-day Pro trial. Shopify handles app billing. Choose the plan based on how many paid channels and first-party workflows you need.</p>
            <Link className="mt-5 inline-flex text-sm font-semibold text-[#555a64] underline decoration-[#b8bbc1] underline-offset-4 transition-colors hover:text-[#111216]" href="/pricing">Compare every plan detail</Link>
          </div>
        </div>

        <div className="mt-16 grid border-y border-black/[0.1] md:grid-cols-2 md:divide-x md:divide-black/[0.1]">
          {plans.map((plan, index) => (
            <article className={`flex min-h-[620px] flex-col py-10 md:px-10 md:py-12 ${index === 0 ? "border-b border-black/[0.1] md:border-b-0 md:pl-0" : "md:pr-0"}`} key={plan.name}>
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-2xl font-semibold tracking-[-0.03em]">{plan.name}</h3>
                  {plan.name === "Pro" ? <span className="text-xs font-semibold text-[#5368c9]">Most complete</span> : null}
                </div>
                <div className="mt-8 flex items-end gap-2">
                  <strong className="text-6xl font-semibold tracking-[-0.055em]">{plan.price}</strong>
                  <span className="pb-2 text-sm text-[#8a8e95]">/ month</span>
                </div>
                <p className="mt-5 max-w-md text-base leading-7 text-[#676b73]">{plan.description}</p>
              </div>

              <ul className="mt-10 border-t border-[#e6e7ea] pt-7">
                {plan.features.map((feature) => (
                  <li className="grid grid-cols-[14px_1fr] gap-3 border-b border-[#efeff0] py-3 text-sm leading-6 text-[#4f535b] last:border-b-0" key={feature}>
                    <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#5b70d6]" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <TrackedLink
                href="/install"
                className={plan.name === "Pro" ? "mt-auto inline-flex min-h-12 items-center justify-center rounded-xl bg-[#111216] px-6 text-sm font-semibold !text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#27292f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-2" : "mt-auto inline-flex min-h-12 items-center justify-center rounded-xl border border-[#d7d9dd] bg-white px-6 text-sm font-semibold text-[#22242a] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#bfc2c7] hover:bg-[#fafafa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-2"}
                event="pricing_cta_click"
                properties={{ plan: plan.name.toLowerCase() }}
              >
                Start {STRIDE_PRICING.trialDays}-day Pro trial
              </TrackedLink>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

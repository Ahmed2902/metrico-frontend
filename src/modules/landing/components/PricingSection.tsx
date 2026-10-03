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
    featured: false,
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
    featured: true,
  },
] as const;

export function PricingSection() {
  return (
    <section id="pricing" className="bg-[#f7f7f5] px-5 py-32 text-[#111216] sm:px-6 md:py-40 lg:py-48" data-track-view="pricing_view">
      <div className="mx-auto max-w-[1180px]">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">Start with the full product. Keep the plan that fits how you advertise.</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-[#676b73]">Every new store starts with a {STRIDE_PRICING.trialDays}-day Pro trial. Shopify handles app billing.</p>
        </div>

        <div className="mt-16 grid gap-4 md:grid-cols-2">
          {plans.map((plan) => (
            <article
              className={`group relative flex min-h-[620px] flex-col overflow-hidden rounded-[30px] border p-7 transition-transform duration-500 hover:-translate-y-1 sm:p-9 ${plan.featured ? "border-[#20232a] bg-[#15171c] text-white shadow-[0_28px_70px_rgba(17,18,22,0.16)]" : "border-[#dedfe2] bg-white text-[#111216] shadow-[0_18px_45px_rgba(17,18,22,0.05)]"}`}
              key={plan.name}
            >
              {plan.featured ? <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-[#5b70d6]/18 blur-3xl" aria-hidden="true" /> : null}

              <div className="relative">
                <h3 className="text-2xl font-semibold tracking-[-0.03em]">{plan.name}</h3>
                <div className="mt-8 flex items-end gap-2">
                  <strong className="text-6xl font-semibold tracking-[-0.055em]">{plan.price}</strong>
                  <span className={`pb-2 text-sm ${plan.featured ? "text-white/45" : "text-[#8a8e95]"}`}>/ month</span>
                </div>
                <p className={`mt-5 max-w-md text-base leading-7 ${plan.featured ? "text-white/58" : "text-[#676b73]"}`}>{plan.description}</p>
              </div>

              <ul className={`relative mt-9 space-y-3 border-t pt-7 ${plan.featured ? "border-white/10" : "border-[#e6e7ea]"}`}>
                {plan.features.map((feature) => (
                  <li className={`flex gap-3 text-sm leading-6 ${plan.featured ? "text-white/72" : "text-[#4f535b]"}`} key={feature}>
                    <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${plan.featured ? "bg-[#91a1ec]" : "bg-[#5b70d6]"}`} aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <TrackedLink
                href="/install"
                className={`relative mt-auto inline-flex min-h-12 items-center justify-center rounded-xl px-6 text-sm font-semibold transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-2 ${plan.featured ? "bg-white !text-[#15171c] hover:bg-[#f0f1f3]" : "bg-[#111216] !text-white hover:bg-[#27292f]"}`}
                event="pricing_cta_click"
                properties={{ plan: plan.name.toLowerCase() }}
              >
                Start {STRIDE_PRICING.trialDays}-day Pro trial
              </TrackedLink>
            </article>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link className="text-sm font-semibold text-[#555a64] underline decoration-[#b8bbc1] underline-offset-4 transition-colors hover:text-[#111216]" href="/pricing">Compare every plan detail</Link>
        </div>
      </div>
    </section>
  );
}

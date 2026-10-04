import { InteractiveProductDemo } from "./InteractiveProductDemo";
import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#f7f6f2] px-5 pb-24 pt-24 text-[#24282d] sm:px-6 md:pb-32 md:pt-28 lg:pb-36 lg:pt-32">
      <div className="public-ambient-grid pointer-events-none absolute inset-0 -z-20 opacity-55" aria-hidden="true" />
      <div className="pointer-events-none absolute left-[58%] top-[14%] -z-10 h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(53,92,222,0.15),rgba(53,92,222,0.035)_44%,transparent_72%)] blur-3xl" aria-hidden="true" />

      <div className="mx-auto max-w-[1380px]">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end lg:gap-16">
          <div>
            <h1 className="w-full max-w-5xl text-[clamp(3.2rem,5.6vw,5.9rem)] font-semibold leading-[0.93] tracking-[-0.065em] text-[#24282d]">
              <span className="block">Know what&apos;s working.</span>
              <span className="mt-2 block text-[#6b6f78]">Know what to do next.</span>
            </h1>
          </div>

          <div className="max-w-xl lg:pb-1">
            <p className="text-lg leading-8 text-[#62666d] md:text-xl md:leading-9">
              Metrico puts Shopify, paid media, inventory, and first-party storefront behavior in one decision workspace so the next investigation is obvious.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <TrackedLink
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#24282d] px-6 text-sm font-semibold !text-white shadow-[0_10px_28px_rgba(17,18,22,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#26282e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2"
                href="/install"
                event="hero_install_click"
                properties={{ origin: "hero" }}
              >
                Install on Shopify
              </TrackedLink>
              <TrackedLink
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#d9dade] bg-white px-6 text-sm font-semibold text-[#22242a] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c8c9ce] hover:bg-[#fbfbfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#355cde] focus-visible:ring-offset-2"
                href="#product"
                event="hero_demo_click"
                properties={{ origin: "hero" }}
              >
                Explore the demo
              </TrackedLink>
            </div>

            <p className="mt-5 text-sm leading-6 text-[#858990]">Eligible 14-day trial, confirmed by Shopify. Recommendations stay under merchant control.</p>
          </div>
        </div>

        <InteractiveProductDemo />
      </div>
    </section>
  );
}

import { InteractiveProductDemo } from "./InteractiveProductDemo";
import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#f7f6f2] px-5 pb-16 pt-14 text-[#24282d] sm:px-6 md:pb-20 md:pt-20 lg:pb-24 lg:pt-20">

      <div className="mx-auto max-w-[1380px]">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end lg:gap-16">
          <div>
            <h1 className="w-full max-w-5xl text-[clamp(2.4rem,4.1vw,3.8rem)] font-semibold leading-[1.08] tracking-[-0.055em] text-[#24282d]">
              <span className="block">Know what&apos;s working.</span>
              <span className="mt-2 block text-[#6b6f78]">Know what to do next.</span>
            </h1>
          </div>

          <div className="max-w-xl lg:pb-1">
            <p className="text-lg leading-8 text-[#62666d] md:text-xl md:leading-9">
              Metrico connects Shopify sales, paid media, inventory and storefront behavior so you can decide what to investigate next.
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

          </div>
        </div>

        <InteractiveProductDemo />
      </div>
    </section>
  );
}

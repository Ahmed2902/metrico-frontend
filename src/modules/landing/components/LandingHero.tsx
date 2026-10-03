import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#f7f7f5] px-5 pb-28 pt-24 text-[#111216] sm:px-6 md:pb-36 md:pt-32 lg:pb-44 lg:pt-36">
      <div className="public-ambient-grid pointer-events-none absolute inset-0 -z-20 opacity-70" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-[32%] -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(91,112,214,0.17),rgba(91,112,214,0.04)_42%,transparent_70%)] blur-3xl" aria-hidden="true" />

      <div className="mx-auto flex max-w-[1320px] flex-col items-center text-center">
        <h1 className="w-full max-w-6xl text-[clamp(3rem,5vw,5.5rem)] font-semibold leading-[0.94] tracking-[-0.06em] text-[#111216]">
          <span className="block">Know what&apos;s working.</span>
          <span className="mt-2 block text-[#6b6f78]">Know what to do next.</span>
        </h1>

        <p className="mt-8 max-w-3xl text-lg leading-8 text-[#62666d] md:text-xl md:leading-9">
          Stride brings Shopify, advertising, inventory, and first-party storefront signals into one decision layer so you can see what deserves more attention and what needs fixing first.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <TrackedLink
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#111216] px-6 text-sm font-semibold !text-white shadow-[0_10px_28px_rgba(17,18,22,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#26282e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-2"
            href="/install"
            event="hero_install_click"
            properties={{ origin: "hero" }}
          >
            Install on Shopify
          </TrackedLink>
          <TrackedLink
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#d9dade] bg-white px-6 text-sm font-semibold text-[#22242a] shadow-[0_8px_24px_rgba(17,18,22,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c8c9ce] hover:bg-[#fbfbfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-2"
            href="#product"
            event="hero_demo_click"
            properties={{ origin: "hero" }}
          >
            See Stride in action
          </TrackedLink>
        </div>

        <p className="mt-6 text-sm leading-6 text-[#858990]">14-day Pro trial. Billing through Shopify. Recommendations stay under merchant control.</p>
      </div>
    </section>
  );
}

import { TrackedLink } from "./TrackedLink";

const rail = ["Home", "Commerce", "Marketing", "Intelligence"] as const;
const attention = ["Campaign efficiency changed", "Inventory pressure increased", "Creative delivery softened"] as const;

export function LandingHero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#f7f7f5] px-5 pb-28 pt-24 text-[#111216] sm:px-6 md:pb-36 md:pt-32 lg:pb-44 lg:pt-36">
      <div className="public-ambient-grid pointer-events-none absolute inset-0 -z-20 opacity-70" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-[28%] -z-10 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(91,112,214,0.18),rgba(91,112,214,0.04)_42%,transparent_70%)] blur-3xl" aria-hidden="true" />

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

        <div className="group relative mt-16 w-full max-w-[1180px] text-left sm:mt-20" aria-label="Illustrative Stride product workspace">
          <div className="pointer-events-none absolute inset-x-[10%] -bottom-12 h-28 rounded-full bg-[#5b70d6]/16 blur-3xl" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-[30px] border border-black/[0.08] bg-white shadow-[0_34px_95px_rgba(18,20,27,0.15)] transition-transform duration-700 ease-out group-hover:scale-[1.008]">
            <div className="flex items-center justify-between gap-4 border-b border-[#e8e9ec] bg-[#fbfbfa] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#5b70d6]" aria-hidden="true" />
                <strong className="text-sm font-semibold text-[#22242a]">Stride workspace</strong>
              </div>
              <span className="text-xs font-medium text-[#92959b]">Illustrative interface</span>
            </div>

            <div className="grid min-h-[490px] md:grid-cols-[190px_1fr]">
              <aside className="hidden border-r border-[#e9eaec] bg-[#fafaf9] p-4 md:block" aria-hidden="true">
                <div className="space-y-1.5">
                  {rail.map((item, index) => (
                    <div className={`rounded-lg px-3 py-2.5 text-xs font-semibold ${index === 0 ? "bg-[#eef1ff] text-[#5368c9]" : "text-[#777b82]"}`} key={item}>{item}</div>
                  ))}
                </div>
                <div className="mt-8 border-t border-[#e4e5e7] pt-5">
                  <div className="h-2 w-20 rounded-full bg-[#e4e5e8]" />
                  <div className="mt-3 h-2 w-28 rounded-full bg-[#ececef]" />
                </div>
              </aside>

              <div className="p-5 sm:p-7 md:p-8">
                <div className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
                  <div className="rounded-2xl border border-[#e5e6e8] bg-[#fcfcfb] p-5 sm:p-6">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="text-xs font-medium text-[#92959b]">Store + advertising</span>
                        <h2 className="mt-1.5 text-xl font-semibold tracking-[-0.03em] text-[#22242a]">Performance overview</h2>
                      </div>
                      <span className="rounded-lg bg-[#eef1ff] px-2.5 py-1.5 text-xs font-semibold text-[#5b70d6]">Connected</span>
                    </div>

                    <div className="mt-7 flex h-44 items-end gap-2 border-b border-[#ececef] pb-1" aria-hidden="true">
                      {[36, 49, 44, 58, 51, 69, 63, 76, 68, 82, 74, 90].map((height, index) => (
                        <div className="relative flex-1" style={{ height: `${height}%` }} key={index}>
                          <span className="absolute inset-x-0 bottom-0 h-full rounded-t-md bg-[linear-gradient(180deg,#8fa0eb,#dce1f7)] opacity-90" />
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3" aria-hidden="true">
                      <div className="h-16 rounded-xl bg-[#f1f2f4]" />
                      <div className="h-16 rounded-xl bg-[#f1f2f4]" />
                      <div className="h-16 rounded-xl bg-[#f1f2f4]" />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#e5e6e8] bg-white p-5 sm:p-6">
                    <span className="text-xs font-medium text-[#92959b]">Needs attention</span>
                    <div className="mt-5 space-y-3">
                      {attention.map((item, index) => (
                        <div className="rounded-xl border border-[#ececef] bg-[#fafafa] p-4" key={item}>
                          <div className="flex items-start gap-3">
                            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${index === 0 ? "bg-[#d99652]" : index === 1 ? "bg-[#5b70d6]" : "bg-[#858990]"}`} aria-hidden="true" />
                            <div><strong className="block text-sm font-semibold text-[#303239]">{item}</strong><span className="mt-1 block text-xs leading-5 text-[#92959b]">Open the evidence before deciding what to change.</span></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#171920] px-5 py-4 text-white">
                  <div><span className="text-xs text-white/40">Decision layer</span><strong className="mt-1 block text-sm font-semibold">Commerce context and paid-media evidence stay together.</strong></div>
                  <span className="rounded-lg border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white/72">Merchant reviews next</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

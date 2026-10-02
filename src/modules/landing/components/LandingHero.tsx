import { TrackedLink } from "./TrackedLink";

const decisionRows = [
  { name: "Canvas Tote", signal: "Strong sales · stock healthy", value: "$18.4k", action: "Keep promoting", tone: "positive" },
  { name: "Linen Shirt", signal: "Spend up · efficiency down", value: "$12.7k", action: "Review campaign", tone: "attention" },
  { name: "Studio Cap", signal: "Low cover at current pace", value: "$8.9k", action: "Watch inventory", tone: "neutral" },
] as const;

const metrics = [
  { label: "Store sales", value: "$39.8k", detail: "+11.8% vs prior period" },
  { label: "Ad spend", value: "$12.1k", detail: "Across connected channels" },
  { label: "Products to review", value: "3", detail: "Based on available evidence" },
] as const;

export function LandingHero() {
  return (
    <section id="top" className="relative overflow-hidden bg-[#fafaf8] text-[#17181b]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(circle_at_78%_18%,rgba(83,111,215,0.09),transparent_36%)]" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-[1240px] items-center gap-14 px-5 pb-20 pt-16 sm:px-6 md:pb-24 md:pt-20 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16 lg:px-8 lg:pb-28 lg:pt-24">
        <div className="max-w-[590px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#dfe3f1] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#536fd7] shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#536fd7]" aria-hidden="true" />
            Shopify commerce + advertising intelligence
          </div>

          <h1 className="mt-6 text-[clamp(3.1rem,4.4vw,3.75rem)] font-bold leading-[0.98] tracking-[-0.055em] text-[#17181b]">
            <span className="block sm:whitespace-nowrap">Know what to promote.</span>
            <span className="mt-1 block text-[#5a5e66] sm:whitespace-nowrap">Know what to fix.</span>
          </h1>

          <p className="mt-7 max-w-[560px] text-lg leading-8 text-[#5f636a] md:text-xl md:leading-9">
            Connect Shopify and your ad channels. See how products, campaigns, and supported creatives perform—and what deserves your attention next.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <TrackedLink
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#17181b] px-6 text-sm font-semibold !text-white shadow-[0_8px_24px_rgba(23,24,27,0.13)] transition-all hover:-translate-y-0.5 hover:bg-[#2d2f34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-2"
              href="/install"
              event="hero_install_click"
              properties={{ origin: "hero" }}
            >
              Install on Shopify
            </TrackedLink>
            <TrackedLink
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d9dade] bg-white px-6 text-sm font-semibold text-[#303238] transition-all hover:-translate-y-0.5 hover:border-[#c9cbd0] hover:bg-[#f7f8fa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#536fd7] focus-visible:ring-offset-2"
              href="#product"
              event="hero_demo_click"
              properties={{ origin: "hero" }}
            >
              See Stride in action
            </TrackedLink>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#777b82]">
            <span>14-day Pro trial</span>
            <span className="hidden h-1 w-1 rounded-full bg-[#b7b9bd] sm:block" aria-hidden="true" />
            <span>Shopify · Meta · TikTok · Google Ads</span>
          </div>
          <p className="mt-3 text-sm leading-6 text-[#777b82]">Built for merchant review. Stride does not silently change your ad campaigns.</p>
        </div>

        <div className="relative lg:pl-2">
          <div className="overflow-hidden rounded-[20px] border border-[#dfe1e5] bg-white shadow-[0_30px_80px_rgba(28,31,38,0.12),0_2px_8px_rgba(28,31,38,0.05)]" aria-label="Illustrative Stride product decision workspace">
            <div className="flex items-center justify-between gap-4 border-b border-[#e8e9eb] bg-[#fbfbfc] px-5 py-4 sm:px-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#536fd7]" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#202226]">Decision overview</p>
                </div>
                <p className="mt-1 pl-4 text-xs text-[#8a8d93]">Illustrative data · last 30 days</p>
              </div>
              <span className="rounded-md border border-[#dde2f5] bg-[#f3f5fd] px-2.5 py-1 text-xs font-medium text-[#536fd7]">Shopify + ads</span>
            </div>

            <div className="grid gap-px bg-[#e8e9eb] sm:grid-cols-3">
              {metrics.map((metric) => (
                <div className="bg-white px-5 py-5" key={metric.label}>
                  <span className="text-xs font-medium text-[#85888e]">{metric.label}</span>
                  <strong className="mt-2 block text-2xl font-semibold tracking-[-0.035em] text-[#202226]">{metric.value}</strong>
                  <span className="mt-1.5 block text-[11px] leading-4 text-[#93969b]">{metric.detail}</span>
                </div>
              ))}
            </div>

            <div className="px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold tracking-[-0.02em] text-[#202226]">What needs attention</h2>
                  <p className="mt-1 text-xs text-[#8a8d93]">Products ranked by the evidence Stride can currently see.</p>
                </div>
                <span className="text-xs font-medium text-[#8a8d93]">3 items</span>
              </div>

              <div className="mt-5 overflow-hidden rounded-xl border border-[#e6e7e9]">
                {decisionRows.map((row, index) => (
                  <div className={`grid gap-3 bg-white px-4 py-4 sm:grid-cols-[1fr_auto] sm:items-center ${index > 0 ? "border-t border-[#ececef]" : ""}`} key={row.name}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <strong className="text-sm font-semibold text-[#202226]">{row.name}</strong>
                        <span className="text-sm font-medium text-[#4b4f56]">{row.value}</span>
                      </div>
                      <span className="mt-1 block text-xs text-[#8a8d93]">{row.signal}</span>
                    </div>
                    <span className={`w-max rounded-md px-2.5 py-1.5 text-xs font-semibold ${row.tone === "positive" ? "bg-[#edf7f1] text-[#26724b]" : row.tone === "attention" ? "bg-[#fff4e8] text-[#9a5c19]" : "bg-[#f1f2f4] text-[#5f636a]"}`}>
                      {row.action}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl bg-[#202226] px-4 py-4 text-white sm:flex sm:items-center sm:justify-between sm:gap-5">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">Next review</span>
                  <strong className="mt-1.5 block text-sm font-semibold">Linen Shirt campaign</strong>
                  <p className="mt-1 text-xs leading-5 text-white/55">Spend increased while efficiency weakened.</p>
                </div>
                <span className="mt-3 inline-flex shrink-0 rounded-md border border-white/12 bg-white/8 px-3 py-2 text-xs font-semibold text-white/80 sm:mt-0">Review campaign</span>
              </div>
            </div>
          </div>

          <div className="pointer-events-none absolute -bottom-8 left-10 right-10 -z-10 h-24 rounded-full bg-[#536fd7]/10 blur-3xl" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

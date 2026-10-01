import { TrackedLink } from "./TrackedLink";

const decisionRows = [
  { name: "Canvas Tote", sales: "$18.4k", ads: "$4.1k", note: "Strong sales · stock healthy", action: "Keep promoting" },
  { name: "Linen Shirt", sales: "$12.7k", ads: "$5.8k", note: "Spend up · efficiency down", action: "Review campaign" },
  { name: "Studio Cap", sales: "$8.9k", ads: "$2.2k", note: "Low cover at current pace", action: "Watch inventory" },
] as const;

export function LandingHero() {
  return (
    <section id="top" className="bg-[#fafaf8] text-[#202124]">
      <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 pb-20 pt-20 sm:px-6 md:pb-28 md:pt-28 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20 lg:px-8 lg:pb-32 lg:pt-32">
        <div className="max-w-[620px]">
          <p className="text-sm font-semibold tracking-[-0.01em] text-[#4668d8]">Commerce + advertising intelligence for Shopify</p>
          <h1 className="mt-6 text-[clamp(3.6rem,7vw,6.6rem)] font-semibold leading-[0.93] tracking-[-0.065em] text-[#202124]">
            Know what to promote. Know what to fix.
          </h1>
          <p className="mt-8 max-w-[590px] text-lg leading-8 text-[#595d64] md:text-xl md:leading-9">
            Connect Shopify and your ad channels. See how products, campaigns, and supported creatives perform—and what deserves your attention next.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <TrackedLink className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[#202124] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#34363a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="/install" event="hero_install_click" properties={{ origin: "hero" }}>Install on Shopify</TrackedLink>
            <TrackedLink className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#d7d7d2] bg-white px-6 text-sm font-semibold text-[#202124] transition-colors hover:border-[#bfc0bb] hover:bg-[#f5f5f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4668d8] focus-visible:ring-offset-2" href="#product" event="hero_demo_click" properties={{ origin: "hero" }}>See Stride in action</TrackedLink>
          </div>
          <p className="mt-6 text-sm leading-6 text-[#767a81]">Built for merchant review. Stride does not silently change your ad campaigns.</p>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-[24px] border border-[#deded9] bg-white shadow-[0_32px_80px_rgba(35,35,30,0.10)]" aria-label="Illustrative Stride product decision workspace">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e5e1] px-5 py-4 sm:px-6">
              <div>
                <p className="text-sm font-semibold text-[#202124]">Products needing attention</p>
                <p className="mt-1 text-xs text-[#767a81]">Illustrative data · last 30 days</p>
              </div>
              <span className="rounded-md border border-[#d8deef] bg-[#f1f4ff] px-2.5 py-1 text-xs font-medium text-[#4668d8]">Shopify + ads</span>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[620px]">
                <div className="grid grid-cols-[1.35fr_.75fr_.75fr_1.25fr] gap-4 border-b border-[#eeeeea] px-6 py-3 text-xs font-medium text-[#767a81]">
                  <span>Product</span><span>Sales</span><span>Ad spend</span><span>Stride</span>
                </div>
                {decisionRows.map((row) => (
                  <div className="grid grid-cols-[1.35fr_.75fr_.75fr_1.25fr] items-center gap-4 border-b border-[#eeeeea] px-6 py-5 last:border-b-0" key={row.name}>
                    <div><strong className="block text-sm font-semibold text-[#202124]">{row.name}</strong><span className="mt-1 block text-xs text-[#767a81]">{row.note}</span></div>
                    <span className="text-sm font-medium text-[#202124]">{row.sales}</span>
                    <span className="text-sm text-[#595d64]">{row.ads}</span>
                    <span className="w-max rounded-md bg-[#f4f4f0] px-2.5 py-1.5 text-xs font-semibold text-[#42454a]">{row.action}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-[#e5e5e1] bg-[#fbfbf9] px-6 py-5">
              <p className="text-sm leading-6 text-[#595d64]"><strong className="font-semibold text-[#202124]">One place to review the decision.</strong> Product sales, paid-media performance, and inventory context stay visible together where supported.</p>
            </div>
          </div>
          <div className="pointer-events-none absolute -bottom-7 -right-5 hidden w-[210px] rounded-2xl border border-[#deded9] bg-[#202124] p-5 text-white shadow-[0_24px_55px_rgba(32,33,36,0.18)] md:block" aria-hidden="true">
            <span className="text-xs text-white/55">What to review next</span>
            <strong className="mt-2 block text-lg leading-6">Linen Shirt campaign</strong>
            <span className="mt-3 block text-xs leading-5 text-white/65">Spend increased while efficiency weakened.</span>
          </div>
        </div>
      </div>
    </section>
  );
}

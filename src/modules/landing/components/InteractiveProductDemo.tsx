const walkthroughs = [
  {
    label: "Campaigns",
    title: "Spot the campaign that changed before you touch the budget.",
    copy: "Compare spend and performance, then open the campaign that needs a closer look.",
    metric: "Spend +24%",
    secondary: "Efficiency −16%",
    action: "Review campaign",
  },
  {
    label: "Creatives",
    title: "See which supported creatives are holding—and which need review.",
    copy: "Use delivery and engagement changes to prioritize creative investigation without pretending every provider exposes the same fields.",
    metric: "CTR −12%",
    secondary: "Frequency +18%",
    action: "Inspect creative",
  },
  {
    label: "Product × Ads",
    title: "Put ad performance next to the product result.",
    copy: "Connect mapped paid-media activity to product sales and inventory context where the required data is available.",
    metric: "$12.7k sales",
    secondary: "$5.8k ad spend",
    action: "Review product",
  },
] as const;

export function InteractiveProductDemo() {
  return (
    <section id="product" className="bg-[#1c1d20] py-20 text-white md:py-24" data-track-view="product_walkthrough_view">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#aebcf0]">Inside Stride</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">A workspace built around the next merchant question.</h2>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-white/65">Campaigns, supported creatives, and product-level ad context are easier to use when each view answers one thing clearly.</p>
        </div>

        <div className="mt-12 overflow-hidden rounded-[20px] border border-white/10 bg-[#242529] shadow-[0_24px_70px_rgba(0,0,0,0.22)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
            <div><strong className="text-sm font-semibold">Stride workspace</strong><span className="ml-3 text-xs text-white/40">Illustrative data</span></div>
            <span className="text-xs text-white/45">Shopify · Meta · TikTok · Google Ads</span>
          </div>
          <div className="divide-y divide-white/10">
            {walkthroughs.map((item, index) => (
              <article className="grid gap-7 px-5 py-8 sm:px-7 md:grid-cols-[0.8fr_1.2fr] md:gap-12 md:py-10" key={item.label}>
                <div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#aebcf0]"><span aria-hidden="true">0{index + 1} ·</span>{" "}<span>{item.label}</span></div>
                  <h3 className="mt-3.5 max-w-lg text-2xl font-semibold tracking-[-0.025em] md:text-[1.7rem]">{item.title}</h3>
                  <p className="mt-3.5 max-w-lg text-base leading-7 text-white/60">{item.copy}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#1f2024] p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-5">
                    <div><span className="text-xs text-white/40">Current review</span><strong className="mt-2 block text-lg font-semibold">{item.action}</strong></div>
                    <span className="rounded-md bg-white/8 px-2.5 py-1 text-xs text-white/60">30 days</span>
                  </div>
                  <div className="mt-7 grid grid-cols-2 gap-3">
                    <div className="border-t border-white/10 pt-4"><span className="text-xs text-white/40">Primary signal</span><strong className="mt-2 block text-2xl tracking-[-0.03em]">{item.metric}</strong></div>
                    <div className="border-t border-white/10 pt-4"><span className="text-xs text-white/40">Context</span><strong className="mt-2 block text-2xl tracking-[-0.03em]">{item.secondary}</strong></div>
                  </div>
                  <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/8" aria-hidden="true"><div className="h-full w-[64%] rounded-full bg-[#7189df]" /></div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

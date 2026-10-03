const walkthroughs = [
  {
    label: "Campaigns",
    title: "Spot the campaign that changed before you touch the budget.",
    copy: "Compare spend, efficiency, and available commerce context, then open the campaign that actually needs a closer look.",
    action: "Review campaign",
    primary: "Spend rising",
    secondary: "Efficiency softening",
  },
  {
    label: "Creatives",
    title: "See which supported creatives are holding—and which deserve review.",
    copy: "Use the delivery and engagement evidence each provider actually exposes instead of pretending every channel has the same creative model.",
    action: "Inspect creative",
    primary: "Delivery stable",
    secondary: "Engagement weakening",
  },
  {
    label: "Product × Ads",
    title: "Put paid-media activity beside the product result.",
    copy: "Connect mapped advertising to product sales and inventory context where the required evidence is available, while keeping unknown evidence unknown.",
    action: "Review product",
    primary: "Demand healthy",
    secondary: "Inventory tightening",
  },
] as const;

export function InteractiveProductDemo() {
  return (
    <section id="product" className="relative overflow-hidden bg-[#111318] px-5 py-32 text-white sm:px-6 md:py-40 lg:py-48" data-track-view="product_walkthrough_view" data-gsap-split>
      <div className="pointer-events-none absolute left-[12%] top-[8%] h-[460px] w-[460px] rounded-full bg-[#5b70d6]/10 blur-[120px]" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-[1320px] gap-16 lg:grid-cols-[0.72fr_1.28fr] lg:gap-20">
        <div className="lg:self-start" data-gsap-pin>
          <div className="lg:sticky lg:top-32">
            <h2 className="max-w-xl text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">The product should answer a question, not create another dashboard to decode.</h2>
            <p className="mt-6 max-w-lg text-lg leading-8 text-white/58">Stride keeps campaign, creative, commerce, and inventory evidence close to the decision you are reviewing.</p>
            <p className="mt-7 text-sm font-medium text-white/38">Illustrative interface. Availability varies by connected provider and evidence.</p>
          </div>
        </div>

        <div className="space-y-8 lg:space-y-12" data-gsap-rail>
          {walkthroughs.map((item, index) => (
            <article
              className="group sticky overflow-hidden rounded-[28px] border border-white/10 bg-[#1a1d24] shadow-[0_32px_90px_rgba(0,0,0,0.24)]"
              style={{ top: `${112 + index * 28}px` }}
              key={item.label}
              data-stack-card
            >
              <div className="grid min-h-[430px] md:grid-cols-[0.86fr_1.14fr]">
                <div className="flex flex-col justify-between border-b border-white/10 p-7 sm:p-9 md:border-b-0 md:border-r">
                  <div>
                    <span className="text-sm font-semibold text-[#aeb8ef]">{item.label}</span>
                    <h3 className="mt-5 text-3xl font-semibold leading-[1.05] tracking-[-0.04em]">{item.title}</h3>
                    <p className="mt-5 text-base leading-7 text-white/55">{item.copy}</p>
                  </div>
                  <span className="mt-9 inline-flex w-max rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white/72">{item.action}</span>
                </div>

                <div className="relative overflow-hidden bg-[#f6f6f4] p-5 text-[#17191f] sm:p-7">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(91,112,214,0.14),transparent_35%)]" aria-hidden="true" />
                  <div className="relative h-full rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_20px_45px_rgba(17,19,24,0.08)] transition-transform duration-700 ease-out group-hover:scale-[1.025] sm:p-6">
                    <div className="flex items-center justify-between gap-4 border-b border-[#ececef] pb-4">
                      <div><span className="text-xs font-medium text-[#8b8e95]">Current review</span><strong className="mt-1 block text-base font-semibold">{item.action}</strong></div>
                      <span className="rounded-lg bg-[#eef1ff] px-2.5 py-1.5 text-xs font-semibold text-[#5b70d6]">30 days</span>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#f7f7f5] p-4"><span className="text-xs text-[#8b8e95]">Primary signal</span><strong className="mt-2 block text-lg font-semibold">{item.primary}</strong></div>
                      <div className="rounded-xl bg-[#f7f7f5] p-4"><span className="text-xs text-[#8b8e95]">Context</span><strong className="mt-2 block text-lg font-semibold">{item.secondary}</strong></div>
                    </div>

                    <div className="mt-6 rounded-xl border border-[#e6e7ea] p-4">
                      <div className="flex items-center justify-between gap-4"><span className="text-xs font-medium text-[#8b8e95]">Evidence timeline</span><span className="text-xs text-[#a0a3a9]">Illustrative</span></div>
                      <div className="mt-5 flex h-24 items-end gap-2" aria-hidden="true">
                        {[42, 56, 48, 71, 64, 78, 69, 84, 76, 91].map((height, barIndex) => (
                          <span className="flex-1 rounded-t-sm bg-[#dce1f7] last:bg-[#5b70d6]" style={{ height: `${height}%` }} key={`${item.label}-${barIndex}`} />
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-4 text-xs text-[#8b8e95]"><span>Shopify + supported paid media</span><span>{index + 1} / {walkthroughs.length}</span></div>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

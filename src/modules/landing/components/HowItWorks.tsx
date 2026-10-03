const steps = [
  {
    title: "Install through Shopify",
    copy: "Start from your Shopify store instead of creating a separate Stride account.",
    detail: "Billing and launch stay inside the Shopify flow.",
  },
  {
    title: "Connect supported ad accounts",
    copy: "Authorize the channels and accounts you want Stride to review.",
    detail: "Meta, TikTok, and Google Ads are handled as provider-aware connections.",
  },
  {
    title: "Review performance and recommendations",
    copy: "Inspect what changed, open the relevant product or campaign, and decide what you want to do next.",
    detail: "Stride provides evidence and recommendations; the merchant keeps control.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white px-5 py-32 text-[#111216] sm:px-6 md:py-40 lg:py-48">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-end lg:gap-20">
          <h2 className="max-w-2xl text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">From install to a useful decision without another setup maze.</h2>
          <p className="max-w-2xl text-lg leading-8 text-[#666a72] lg:justify-self-end">The workflow stays simple: install Stride, connect the evidence you want it to use, then review what deserves attention.</p>
        </div>

        <div className="public-horizontal-accordion mt-16">
          {steps.map((step, index) => (
            <article
              className="group min-h-[360px] cursor-default overflow-hidden rounded-[26px] border border-[#dfe1e5] bg-[#f7f7f5] p-7 outline-none focus-visible:ring-2 focus-visible:ring-[#5b70d6] focus-visible:ring-offset-4 sm:p-8"
              tabIndex={0}
              key={step.title}
            >
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-[#92959b]">0{index + 1}</span>
                    <span className="h-2 w-2 rounded-full bg-[#5b70d6] opacity-35 transition-opacity duration-300 group-hover:opacity-100 group-focus:opacity-100" aria-hidden="true" />
                  </div>
                  <h3 className="mt-8 max-w-sm text-2xl font-semibold leading-tight tracking-[-0.035em] md:text-3xl">{step.title}</h3>
                  <p className="mt-5 max-w-md text-base leading-7 text-[#676b73]">{step.copy}</p>
                </div>

                <div className="mt-10 border-t border-[#dfe1e5] pt-5">
                  <p className="max-w-md text-sm leading-6 text-[#858990]">{step.detail}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const outcomes = [
  {
    number: "01",
    title: "See which products and campaigns deserve attention.",
    copy: "Review product sales beside paid-media performance so a strong store result, a weak campaign, or a mismatch between the two is easier to spot.",
    detail: "Products · campaigns · ads",
  },
  {
    number: "02",
    title: "Understand creatives without another reporting wall.",
    copy: "Use supported creative performance to see what is holding, what is weakening, and where there is not enough information to make a useful call yet.",
    detail: "Supported creative metrics",
  },
  {
    number: "03",
    title: "Bring inventory into promotion decisions when it matters.",
    copy: "When inventory data is available and configured for use, Stride can add stock context so promotion reviews do not ignore what the store can actually fulfill.",
    detail: "Commerce + inventory context",
  },
] as const;

const steps = [
  ["1", "Install through Shopify", "Start from your Shopify store rather than creating a separate Stride account."],
  ["2", "Connect your ad channels", "Authorize the supported advertising accounts you want Stride to review."],
  ["3", "Review performance and recommendations", "Use the workspace to inspect what changed and decide what you want to do next."],
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="border-y border-[#e5e5e1] bg-white py-20 text-[#202124] md:py-28" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#4668d8]">What Stride helps you decide</p>
            <h2 className="mt-5 text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">Less time reading dashboards. More clarity on what needs a closer look.</h2>
            <p className="mt-6 text-lg leading-8 text-[#595d64]">Stride is designed around merchant questions, not around showing every metric a provider can return.</p>
          </div>
          <div className="border-t border-[#d9d9d4]">
            {outcomes.map((outcome) => (
              <article className="grid gap-4 border-b border-[#d9d9d4] py-8 sm:grid-cols-[72px_1fr] sm:py-10" key={outcome.number}>
                <span className="text-sm font-semibold text-[#9a9ca1]">{outcome.number}</span>
                <div>
                  <h3 className="max-w-2xl text-2xl font-semibold tracking-[-0.03em] md:text-3xl">{outcome.title}</h3>
                  <p className="mt-4 max-w-2xl text-base leading-7 text-[#595d64] md:text-lg md:leading-8">{outcome.copy}</p>
                  <span className="mt-5 inline-block text-sm font-medium text-[#4668d8]">{outcome.detail}</span>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div id="how-it-works" className="mt-24 border-t border-[#d9d9d4] pt-12 md:mt-32 md:pt-14">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#4668d8]">How it works</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">From Shopify install to a useful review in three steps.</h2>
          </div>
          <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {steps.map(([index, title, copy]) => (
              <article className="border-t border-[#d9d9d4] pt-6" key={title}>
                <span className="text-sm font-semibold text-[#9a9ca1]">{index}</span>
                <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em]">{title}</h3>
                <p className="mt-3 text-base leading-7 text-[#595d64]">{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

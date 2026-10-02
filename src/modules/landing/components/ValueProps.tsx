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

export function ValueProps() {
  return (
    <section id="outcomes" className="border-y border-[#e4e5e7] bg-white py-20 text-[#17181b] md:py-24" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#536fd7]">What Stride helps you decide</p>
            <h2 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">Less time reading dashboards. More clarity on what needs a closer look.</h2>
            <p className="mt-5 text-lg leading-8 text-[#5f636a]">Stride is designed around merchant questions, not around showing every metric a provider can return.</p>
          </div>
          <div className="border-t border-[#d9dade]">
            {outcomes.map((outcome) => (
              <article className="grid gap-4 border-b border-[#d9dade] py-8 sm:grid-cols-[64px_1fr] sm:py-9" key={outcome.number}>
                <span className="text-sm font-semibold text-[#9a9ca1]">{outcome.number}</span>
                <div>
                  <h3 className="max-w-2xl text-2xl font-semibold tracking-[-0.025em] md:text-[1.7rem]">{outcome.title}</h3>
                  <p className="mt-3.5 max-w-2xl text-base leading-7 text-[#5f636a] md:text-lg md:leading-8">{outcome.copy}</p>
                  <span className="mt-4 inline-block text-sm font-medium text-[#536fd7]">{outcome.detail}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

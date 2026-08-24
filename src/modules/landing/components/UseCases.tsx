const useCases = [
  {
    label: "A winner takes off",
    title: "Scale it without creating tomorrow’s stockout.",
    copy: "Northstar shows whether the product can actually support the extra demand before you add more budget.",
    tone: "bg-[#004c3f] text-white",
  },
  {
    label: "Stock gets tight",
    title: "Protect the product without killing the campaign.",
    copy: "Reduce pressure just enough to bridge the replenishment gap while keeping a strong campaign alive.",
    tone: "bg-[#171923] text-white",
  },
  {
    label: "Creative gets tired",
    title: "Refresh the ad, not the whole strategy.",
    copy: "Spot when attention is fading so you can test a new hook without blaming a healthy product.",
    tone: "bg-[#5b5ce2] text-white",
  },
  {
    label: "The answer is not obvious",
    title: "Know when to wait instead of forcing a decision.",
    copy: "When there is not enough evidence yet, Northstar can tell you to test smaller or collect more data instead of pretending certainty.",
    tone: "bg-[#e7e4da] text-zinc-950",
  },
] as const;

export function UseCases() {
  return (
    <section id="use-cases" className="bg-[#f4f4ef] py-24 text-zinc-950 md:py-32" data-track-view="use_cases_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="max-w-5xl">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">Built for real growth pressure</span>
          <h2 className="mt-5 text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[82px] lg:leading-[0.95]">When growth gets complicated, the next move should stay simple.</h2>
        </div>

        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {useCases.map((item) => (
            <article key={item.label} className={`min-h-[360px] rounded-[32px] p-7 shadow-xl shadow-black/5 transition-transform duration-300 hover:-translate-y-1 md:p-10 lg:p-12 ${item.tone}`}>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-55">{item.label}</span>
              <h3 className="mt-6 max-w-xl text-4xl font-bold tracking-[-0.05em] md:text-5xl">{item.title}</h3>
              <p className="mt-5 max-w-lg text-lg leading-relaxed opacity-70">{item.copy}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-zinc-300 pt-8 text-sm font-semibold text-zinc-500" aria-label="Example Shopify categories">
          <span className="text-zinc-950">Made for inventory-sensitive brands:</span>
          <span>Fashion</span><span>Beauty</span><span>Footwear</span><span>Supplements</span><span>Accessories</span><span>Home</span>
        </div>
      </div>
    </section>
  );
}

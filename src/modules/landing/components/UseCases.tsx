const useCases = [
  {
    label: "Campaign efficiency changes",
    title: "See the historical drivers before changing spend.",
    copy: "Metrico can show when spend, Meta ROAS, CPA, CTR, CPC, CPM, or frequency moved enough to deserve investigation.",
    tone: "border border-[var(--lp-line)] bg-[var(--lp-raised)] text-[var(--lp-text)]",
  },
  {
    label: "A commerce winner is underexposed",
    title: "Find controlled-test candidates with explicit mapping evidence.",
    copy: "When Shopify outcomes are strong and high-confidence mapped Meta exposure is low, Metrico can surface an opportunity to investigate—not a guaranteed scale instruction.",
    tone: "border border-[var(--lp-line)] bg-[var(--lp-raised)] text-[var(--lp-text)]",
  },
  {
    label: "Creative symptoms appear",
    title: "Review repeat exposure when engagement weakens.",
    copy: "Historical frequency, CTR, CPA, and efficiency changes can flag fatigue symptoms without inventing a future failure probability.",
    tone: "border border-[var(--lp-line)] bg-[var(--lp-raised)] text-[var(--lp-text)]",
  },
  {
    label: "The evidence is incomplete",
    title: "Know when the correct answer is more data.",
    copy: "Limited order history, weak mapping confidence, missing cost coverage, or untrusted inventory become visible blockers instead of hidden uncertainty.",
    tone: "bg-[var(--lp-surface)] text-[var(--lp-text)]",
  },
] as const;

export function UseCases() {
  return (
    <section id="use-cases" className="bg-[var(--lp-surface)] py-24 text-[var(--lp-text)] md:py-32" data-track-view="use_cases_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="max-w-5xl">
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--lp-text-3)]">Built for evidence-first growth decisions</span>
          <h2 className="mt-5 text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[82px] lg:leading-[0.95]">When the numbers move, know what deserves investigation.</h2>
        </div>

        <div className="mt-16 grid gap-5 md:grid-cols-2">
          {useCases.map((item) => (
            <article key={item.label} className={`min-h-[360px] rounded-[20px] p-7 transition-transform duration-300 hover:-translate-y-1 md:p-10 lg:p-12 ${item.tone}`}>
              <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-55">{item.label}</span>
              <h3 className="mt-6 max-w-xl text-4xl font-bold tracking-[-0.05em] md:text-5xl">{item.title}</h3>
              <p className="mt-5 max-w-lg text-lg leading-relaxed opacity-70">{item.copy}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--lp-line)] pt-8 text-sm font-semibold text-[var(--lp-text-3)]" aria-label="Example Shopify categories">
          <span className="text-[var(--lp-text)]">Useful across Shopify categories:</span>
          <span>Fashion</span><span>Beauty</span><span>Footwear</span><span>Supplements</span><span>Accessories</span><span>Home</span>
        </div>
      </div>
    </section>
  );
}

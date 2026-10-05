const campaigns = [
  ["Prospecting · Broad", "$18.4k", "2.31×", "Review"],
  ["Retargeting · 30d", "$9.8k", "5.12×", "Healthy"],
  ["New arrivals", "$7.2k", "3.84×", "Hold"],
] as const;

const funnel = [
  ["Sessions", "18,492", 100],
  ["Product viewers", "13,388", 72],
  ["Added to cart", "2,490", 34],
  ["Checkout started", "1,701", 23],
  ["Linked purchase", "1,051", 14],
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="bg-white px-5 py-32 text-[#24282d] sm:px-6 md:py-40 lg:py-48" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 lg:grid-cols-[1.08fr_.92fr] lg:items-end lg:gap-20">
          <h2 className="max-w-4xl text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl">The useful part is not seeing more data. It is knowing where to look next.</h2>

          <aside className="border-l-2 border-[#355cde] pl-6 lg:justify-self-end">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#646b74]">What Metrico keeps visible</span>
            <p className="mt-4 max-w-xl text-xl font-medium leading-8 tracking-[-0.02em] text-[#30333a]">The evidence that changes the decision stays close together.</p>
            <div className="mt-5 grid gap-3 text-sm leading-6 text-[#686c74] sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <span>Paid-media change</span>
              <span>Product + inventory context</span>
              <span>Storefront behavior</span>
            </div>
          </aside>
        </div>

        <div className="mt-20 border-y border-black/[0.09]">
          <article className="grid gap-10 py-14 lg:grid-cols-[0.68fr_1.32fr] lg:items-center lg:gap-20 lg:py-20">
            <div>
              <h3 className="max-w-lg text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Which campaign actually needs attention?</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-[#686c74]">Scan for the change, not the whole account. Spend, efficiency, and the review state sit together so the problem row is obvious.</p>
            </div>

            <div className="overflow-hidden rounded-[22px] border border-[#dadce0] bg-white shadow-[0_18px_55px_rgba(17,18,22,0.07)]">
              <div className="flex items-center justify-between gap-4 border-b border-[#ececef] bg-[#fafaf9] px-5 py-4 sm:px-6">
                <div>
                  <span className="text-xs font-medium text-[#646b74]">Campaign review</span>
                  <strong className="mt-1 block text-sm font-semibold">One campaign needs a closer look</strong>
                </div>
                <span className="rounded-lg bg-[#fff3e8] px-3 py-1.5 text-xs font-semibold text-[#845400]">1 needs review</span>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 border-b border-[#ececef] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646b74] sm:px-6"><span>Campaign</span><span>Spend</span><span>ROAS</span><span>Signal</span></div>
              {campaigns.map(([name, spend, roas, signal]) => (
                <div className={`grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-5 py-5 text-sm sm:px-6 ${signal === "Review" ? "bg-[#fffaf5]" : "border-t border-[#eeeeef]"}`} key={name}>
                  <strong className="font-semibold">{name}</strong><span>{spend}</span><span>{roas}</span><span className={signal === "Review" ? "rounded-md bg-[#fff1e4] px-2.5 py-1.5 text-xs font-semibold text-[#845400]" : signal === "Healthy" ? "text-xs font-semibold text-[#3f7a5d]" : "text-xs font-semibold text-[#6f737a]"}>{signal}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="grid gap-10 border-t border-black/[0.09] bg-[#15171c] px-6 py-14 text-white sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-20 lg:px-12 lg:py-20">
            <div>
              <h3 className="max-w-2xl text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Which product should you push—and which one should you protect?</h3>
              <p className="mt-5 max-w-xl text-base leading-7 text-white/62">Revenue alone can tell the wrong story. Metrico keeps demand, paid exposure, and stock pressure together so you can spot when scaling would create a fulfillment problem.</p>
              <div className="mt-8 max-w-xl border-l border-white/15 pl-5">
                <p className="text-sm leading-6 text-white/72">When the required evidence is available, Metrico can surface the risk before you put more budget behind the product.</p>
              </div>
            </div>

            <div className="rounded-[22px] border border-white/10 bg-white/[0.045] p-6 sm:p-7">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <span className="text-xs text-white/75">Classic Trouser</span>
                  <strong className="mt-1.5 block text-2xl font-semibold tracking-[-0.035em]">Selling well. Stock is getting tight.</strong>
                </div>
                <span className="rounded-lg bg-[#3a2a18] px-3 py-1.5 text-xs font-semibold text-[#f0bd79]">Protect stock</span>
              </div>

              <div className="mt-8 grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-5">
                <Metric label="Revenue" value="$18.9k" />
                <Metric label="Mapped spend" value="$4.1k" />
                <Metric label="Stock cover" value="4.3d" />
              </div>

              <div className="mt-6 flex items-start gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#e9b572]" aria-hidden="true" />
                <div>
                  <strong className="block text-sm font-semibold text-white/88">Review availability before increasing spend.</strong>
                  <p className="mt-1.5 text-sm leading-6 text-white/48">Recommendations only appear when the required evidence is available.</p>
                </div>
              </div>
            </div>
          </article>

          <article className="grid gap-10 border-t border-black/[0.09] py-14 lg:grid-cols-[0.68fr_1.32fr] lg:items-center lg:gap-20 lg:py-20">
            <div>
              <h3 className="max-w-xl text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Where does the storefront journey start leaking?</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-[#686c74]">Metrico Pixel turns first-party events into an observed funnel, then keeps the weak step visible so you know where to investigate first.</p>

              <div className="mt-7 max-w-md rounded-[18px] border border-[#dce1f7] bg-[#f4f6ff] p-5">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#47557f]">What needs attention</span>
                <strong className="mt-2 block text-lg font-semibold tracking-[-0.02em] text-[#2c3975]">Checkout abandonment increased.</strong>
                <p className="mt-2 text-sm leading-6 text-[#47557f]">Start by reviewing the checkout step before changing acquisition spend.</p>
              </div>
            </div>

            <div className="rounded-[22px] border border-[#e0e2e6] bg-[#fbfbfa] p-6 sm:p-7">
              <div className="flex items-center justify-between gap-4 border-b border-[#dfe1e5] pb-4"><strong className="text-sm font-semibold">Observed funnel</strong><span className="text-xs text-[#646b74]">Illustrative</span></div>
              <div className="mt-6 space-y-5">
                {funnel.map(([label, value, width]) => (
                  <div key={label}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="font-semibold">{label}</span><span className="text-[#646b74]">{value}</span></div>
                    <div className="h-1.5 rounded-full bg-[#eceef4]"><div className="h-1.5 rounded-full bg-[#355cde]" style={{ width: `${width}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="px-4 first:pl-0 last:pr-0"><span className="text-[11px] text-white/75">{label}</span><strong className="mt-1.5 block text-lg font-semibold">{value}</strong></div>;
}

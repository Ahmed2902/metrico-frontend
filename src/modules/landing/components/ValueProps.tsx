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
    <section id="outcomes" className="bg-white px-5 py-32 text-[#111216] sm:px-6 md:py-40 lg:py-48" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-end lg:gap-20">
          <h2 className="max-w-4xl text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl">The useful part is not seeing more data. It is knowing where to look next.</h2>
          <p className="max-w-xl text-lg leading-8 text-[#686c74] lg:justify-self-end">Stride keeps the evidence close to the decision: paid-media change, product economics, inventory pressure, and storefront behavior.</p>
        </div>

        <div className="mt-20 border-y border-black/[0.09]">
          <article className="grid gap-10 py-14 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-20 lg:py-20">
            <div>
              <h3 className="max-w-lg text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Which campaign actually needs attention?</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-[#686c74]">Scan for the change, not the whole account. Spend, efficiency, and the review state sit together so the problem row is obvious.</p>
            </div>

            <div className="overflow-hidden border-y border-[#dedfe2] bg-white">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 border-b border-[#ececef] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9a9da4] sm:px-5"><span>Campaign</span><span>Spend</span><span>ROAS</span><span>Signal</span></div>
              {campaigns.map(([name, spend, roas, signal]) => (
                <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 border-b border-[#eeeeef] px-4 py-5 text-sm last:border-b-0 sm:px-5" key={name}>
                  <strong className="font-semibold">{name}</strong><span>{spend}</span><span>{roas}</span><span className={signal === "Review" ? "text-xs font-semibold text-[#9a641f]" : signal === "Healthy" ? "text-xs font-semibold text-[#3f7a5d]" : "text-xs font-semibold text-[#6f737a]"}>{signal}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="grid gap-10 border-t border-black/[0.09] bg-[#15171c] px-6 py-14 text-white sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:gap-20 lg:px-12 lg:py-20">
            <div>
              <h3 className="max-w-2xl text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Which product should you push—and which one should you protect?</h3>
              <p className="mt-5 max-w-xl text-base leading-7 text-white/58">Revenue alone can tell the wrong story. Product performance becomes more useful when mapped spend and stock cover stay visible beside it.</p>
            </div>

            <div className="border-y border-white/12 py-5">
              <div className="flex items-start justify-between gap-5">
                <div><span className="text-xs text-white/40">Classic Trouser</span><strong className="mt-1.5 block text-2xl font-semibold tracking-[-0.035em]">Strong demand, tight stock.</strong></div>
                <span className="text-xs font-semibold text-[#e9b572]">Protect stock</span>
              </div>
              <div className="mt-8 grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-5">
                <Metric label="Revenue" value="$18.9k" />
                <Metric label="Mapped spend" value="$4.1k" />
                <Metric label="Stock cover" value="4.3d" />
              </div>
              <p className="mt-5 text-sm leading-6 text-white/48">Review availability before increasing paid exposure. Unknown or unreliable inventory evidence stays unavailable rather than becoming a recommendation input.</p>
            </div>
          </article>

          <article className="grid gap-10 border-t border-black/[0.09] py-14 lg:grid-cols-[0.72fr_1.28fr] lg:items-center lg:gap-20 lg:py-20">
            <div>
              <h3 className="max-w-xl text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-4xl">Where does the storefront journey start leaking?</h3>
              <p className="mt-5 max-w-md text-base leading-7 text-[#686c74]">Stride Pixel turns first-party events into an observed funnel, then keeps the weak step visible without claiming correlation is causation.</p>
              <p className="mt-6 text-sm font-semibold text-[#5368c9]">Checkout abandonment increased · investigate checkout</p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-4 border-b border-[#dfe1e5] pb-4"><strong className="text-sm font-semibold">Observed funnel</strong><span className="text-xs text-[#92959b]">Illustrative</span></div>
              <div className="mt-6 space-y-5">
                {funnel.map(([label, value, width]) => (
                  <div key={label}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="font-semibold">{label}</span><span className="text-[#777b82]">{value}</span></div>
                    <div className="h-1.5 rounded-full bg-[#eceef4]"><div className="h-1.5 rounded-full bg-[#5b70d6]" style={{ width: `${width}%` }} /></div>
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
  return <div className="px-4 first:pl-0 last:pr-0"><span className="text-[11px] text-white/38">{label}</span><strong className="mt-1.5 block text-lg font-semibold">{value}</strong></div>;
}

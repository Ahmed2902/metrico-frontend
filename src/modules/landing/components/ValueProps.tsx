const campaigns = [
  ["Prospecting · Broad", "$18.4k", "2.31×", "Review"],
  ["Retargeting · 30d", "$9.8k", "5.12×", "Healthy"],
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
        <div className="max-w-4xl">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">Three questions Stride helps you answer quickly.</h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#686c74]">The point is not to show you more metrics. It is to make the next investigation obvious.</p>
        </div>

        <div className="mt-16 grid grid-flow-dense gap-4 lg:grid-cols-12">
          <article className="group overflow-hidden rounded-[28px] border border-[#dfe1e5] bg-[#f8f8f6] p-7 sm:p-9 lg:col-span-7">
            <div className="grid gap-8 xl:grid-cols-[0.72fr_1.28fr] xl:items-end">
              <div>
                <h3 className="text-3xl font-semibold leading-tight tracking-[-0.04em]">Which campaign needs attention?</h3>
                <p className="mt-4 max-w-md text-base leading-7 text-[#686c74]">Compare spend and efficiency, then open the campaign that changed instead of scanning every row.</p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#dedfe2] bg-white shadow-[0_18px_42px_rgba(17,18,22,0.06)] transition-transform duration-700 ease-out group-hover:scale-[1.015]">
                <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 border-b border-[#ececef] bg-[#fbfbfa] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9a9da4]"><span>Campaign</span><span>Spend</span><span>ROAS</span><span>Signal</span></div>
                {campaigns.map(([name, spend, roas, signal]) => (
                  <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 border-b border-[#eeeeef] px-4 py-4 text-sm last:border-b-0" key={name}>
                    <strong className="font-semibold">{name}</strong><span>{spend}</span><span>{roas}</span><span className={signal === "Review" ? "rounded-lg bg-[#fff1e4] px-2.5 py-1.5 text-xs font-semibold text-[#9a641f]" : "rounded-lg bg-[#edf5ef] px-2.5 py-1.5 text-xs font-semibold text-[#3f7a5d]"}>{signal}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <article className="group overflow-hidden rounded-[28px] border border-black/[0.08] bg-[#171920] p-7 text-white sm:p-9 lg:col-span-5">
            <h3 className="max-w-md text-3xl font-semibold leading-tight tracking-[-0.04em]">Which product should I push—or protect?</h3>
            <p className="mt-4 max-w-md text-base leading-7 text-white/58">Put product revenue, mapped ad spend, and stock cover next to each other before you increase demand.</p>

            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.055] p-5 transition-transform duration-700 ease-out group-hover:scale-[1.015]">
              <div className="flex items-start justify-between gap-5">
                <div><span className="text-xs text-white/42">Product</span><strong className="mt-1 block text-lg">Classic Trouser</strong></div>
                <span className="rounded-lg bg-[#fff1e4] px-2.5 py-1.5 text-xs font-semibold text-[#9a641f]">Protect stock</span>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3">
                <Metric label="Revenue" value="$18.9k" />
                <Metric label="Mapped spend" value="$4.1k" />
                <Metric label="Stock cover" value="4.3d" />
              </div>
              <div className="mt-6 border-t border-white/10 pt-4 text-sm leading-6 text-white/52">Strong demand, but stock cover is tight. Review availability before increasing paid exposure.</div>
            </div>
          </article>

          <article className="group overflow-hidden rounded-[28px] border border-[#dfe1e5] bg-[#eef1ff] p-7 sm:p-9 lg:col-span-12">
            <div className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-center">
              <div>
                <h3 className="max-w-xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Where is the storefront funnel leaking?</h3>
                <p className="mt-4 max-w-lg text-base leading-7 text-[#62666d]">Stride Pixel turns observed storefront events into a funnel you can read in seconds, then points you to the step worth investigating.</p>
                <div className="mt-7 inline-flex rounded-xl border border-[#d7dcf3] bg-white/75 px-4 py-3 text-sm font-semibold text-[#3f4f9f]">Checkout abandonment increased · investigate checkout</div>
              </div>

              <div className="rounded-2xl border border-[#d9dded] bg-white p-5 shadow-[0_18px_45px_rgba(58,70,125,0.08)] transition-transform duration-700 ease-out group-hover:scale-[1.01] sm:p-6">
                <div className="flex items-center justify-between gap-4"><strong className="text-sm font-semibold">Observed funnel</strong><span className="text-xs text-[#92959b]">Illustrative</span></div>
                <div className="mt-6 space-y-4">
                  {funnel.map(([label, value, width]) => (
                    <div key={label}>
                      <div className="mb-2 flex items-center justify-between gap-4 text-sm"><span className="font-semibold">{label}</span><span className="text-[#777b82]">{value}</span></div>
                      <div className="h-2 rounded-full bg-[#eceef4]"><div className="h-2 rounded-full bg-[#5b70d6]" style={{ width: `${width}%` }} /></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-white/10 bg-black/10 p-3"><span className="text-[11px] text-white/38">{label}</span><strong className="mt-1.5 block text-lg font-semibold">{value}</strong></div>;
}

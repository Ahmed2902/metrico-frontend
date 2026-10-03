const signalRows = [
  ["Canvas Tote", "Keep promoting", "Healthy stock"],
  ["Linen Shirt", "Review campaign", "Efficiency softened"],
  ["Studio Cap", "Watch inventory", "Low cover"],
] as const;

export function ValueProps() {
  return (
    <section id="outcomes" className="bg-[#f7f7f5] px-5 py-32 text-[#111216] sm:px-6 md:py-40 lg:py-48" data-track-view="value_props_view">
      <div className="mx-auto max-w-[1320px]">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-5xl md:text-6xl">One place to understand what changed—and what deserves attention.</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-[#666a72]">Stride is organized around merchant decisions, not around squeezing every provider metric onto one screen.</p>
        </div>

        <div className="mt-16 grid grid-flow-dense gap-4 lg:auto-rows-[220px] lg:grid-cols-12">
          <article className="group public-bento-glow relative overflow-hidden rounded-[28px] border border-black/[0.08] bg-[#111318] p-7 text-white shadow-[0_22px_55px_rgba(17,18,22,0.12)] sm:p-9 lg:col-span-7 lg:row-span-2">
            <div className="relative z-10 flex h-full flex-col">
              <div className="max-w-xl">
                <h3 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Product × Ads, without the spreadsheet archaeology.</h3>
                <p className="mt-4 max-w-lg text-base leading-7 text-white/60">Review product performance beside mapped advertising and inventory context when the required evidence is available.</p>
              </div>
              <div className="mt-8 flex-1 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.055] p-4 transition-transform duration-700 ease-out group-hover:scale-[1.02] sm:p-5">
                <div className="grid grid-cols-[1fr_auto_auto] gap-4 border-b border-white/10 pb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/35"><span>Product</span><span>Signal</span><span>Action</span></div>
                {signalRows.map(([name, action, signal]) => (
                  <div className="grid grid-cols-[1fr_auto] gap-4 border-b border-white/8 py-4 last:border-b-0 sm:grid-cols-[1fr_1fr_auto] sm:items-center" key={name}>
                    <strong className="text-sm font-semibold">{name}</strong>
                    <span className="hidden text-xs text-white/45 sm:block">{signal}</span>
                    <span className="w-max rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/78">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <article className="group relative overflow-hidden rounded-[28px] border border-[#dfe1e5] bg-white p-7 shadow-[0_18px_45px_rgba(17,18,22,0.06)] sm:p-9 lg:col-span-5 lg:row-span-2">
            <div className="flex h-full flex-col">
              <div>
                <h3 className="text-3xl font-semibold tracking-[-0.04em]">Campaign and creative intelligence that points somewhere.</h3>
                <p className="mt-4 text-base leading-7 text-[#6b6f77]">See what moved, then open the campaign or supported creative that needs a closer look.</p>
              </div>
              <div className="mt-8 flex flex-1 flex-col justify-end gap-3 transition-transform duration-700 ease-out group-hover:scale-[1.02]">
                <div className="rounded-2xl border border-[#e4e5e8] bg-[#f8f8f6] p-4">
                  <div className="flex items-center justify-between gap-4"><strong className="text-sm font-semibold">Prospecting · Meta</strong><span className="text-xs font-semibold text-[#9a5c19]">Review</span></div>
                  <div className="mt-4 h-20 rounded-xl bg-[linear-gradient(135deg,#eceefb,#f8f8f6_56%,#e9ecf8)]" aria-hidden="true" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#e4e5e8] p-4"><span className="text-xs text-[#898d94]">Delivery</span><strong className="mt-2 block text-lg">Holding</strong></div>
                  <div className="rounded-2xl border border-[#e4e5e8] p-4"><span className="text-xs text-[#898d94]">Efficiency</span><strong className="mt-2 block text-lg">Weakened</strong></div>
                </div>
              </div>
            </div>
          </article>

          <article className="group overflow-hidden rounded-[24px] border border-[#dfe1e5] bg-white p-7 lg:col-span-4">
            <div className="transition-transform duration-700 ease-out group-hover:scale-[1.025]">
              <h3 className="text-2xl font-semibold tracking-[-0.035em]">Inventory-aware promotion</h3>
              <p className="mt-3 text-sm leading-6 text-[#6b6f77]">Bring stock pressure into the review before you keep pushing demand.</p>
              <div className="mt-6 h-2 overflow-hidden rounded-full bg-[#eceef1]" aria-hidden="true"><div className="h-full w-[38%] rounded-full bg-[#5b70d6]" /></div>
            </div>
          </article>

          <article className="group overflow-hidden rounded-[24px] border border-[#dfe1e5] bg-[#eef1ff] p-7 lg:col-span-4">
            <div className="transition-transform duration-700 ease-out group-hover:scale-[1.025]">
              <h3 className="text-2xl font-semibold tracking-[-0.035em]">Storefront behavior, in context</h3>
              <p className="mt-3 text-sm leading-6 text-[#62666d]">Use first-party observed journeys and funnel evidence without presenting correlation as causal proof.</p>
              <div className="mt-6 flex items-center gap-2" aria-hidden="true">{["View", "Cart", "Checkout", "Purchase"].map((step, index) => <span className="rounded-lg bg-white/75 px-2.5 py-1.5 text-[11px] font-semibold text-[#5a5e66]" key={step}>{index < 3 ? `${step} →` : step}</span>)}</div>
            </div>
          </article>

          <article className="group overflow-hidden rounded-[24px] border border-black/[0.08] bg-[#181a20] p-7 text-white lg:col-span-4">
            <div className="transition-transform duration-700 ease-out group-hover:scale-[1.025]">
              <h3 className="text-2xl font-semibold tracking-[-0.035em]">Recommendations you still control</h3>
              <p className="mt-3 text-sm leading-6 text-white/58">Stride surfaces evidence and a next review. It does not silently change campaign budgets or targeting.</p>
              <span className="mt-6 inline-flex rounded-lg border border-white/12 bg-white/8 px-3 py-2 text-xs font-semibold text-white/72">Merchant-controlled action</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

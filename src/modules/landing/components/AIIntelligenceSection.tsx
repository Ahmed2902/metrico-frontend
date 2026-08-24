import { Pill } from "./LandingPrimitives";

const signals = [
  "Shopify",
  "Orders",
  "Inventory",
  "Products",
  "Meta Ads",
  "Campaigns",
  "Creatives",
  "TikTok Ads",
  "Forecasts",
  "Northstar AI",
  "Recommendations",
] as const;

const outcomes = [
  ["01", "Reads the business", "Store performance, inventory, campaigns, and creatives enter the same decision view."],
  ["02", "Understands the context", "Northstar separates a weak ad from a strong ad attached to the wrong product constraint."],
  ["03", "Does the analysis work", "You get the next move first — scale, protect, refresh, or test — with the reason one layer deeper."],
] as const;

export function AIIntelligenceSection() {
  return (
    <section className="overflow-hidden bg-[#0b0d0c] py-24 text-white md:py-32" data-track-view="ai_intelligence_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid items-start gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20">
          <div>
            <Pill className="mb-6 border-white/10 bg-white/[0.04] text-zinc-200">Northstar AI</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[78px] lg:leading-[0.95]">
              AI that does the analysis work for you.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">
              Northstar AI reads your store, Meta and TikTok performance, inventory, products, campaigns, and creatives together — then turns the noise into a clear next move.
            </p>
          </div>

          <div className="rounded-[34px] border border-white/10 bg-[#111512] p-6 shadow-[0_30px_100px_rgba(0,0,0,.28)] md:p-8 lg:p-10">
            <div className="flex flex-col gap-5 border-b border-white/10 pb-7 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7f9f90]">From raw signals to one decision</span>
                <strong className="mt-2 block text-2xl font-semibold tracking-tight md:text-3xl">Northstar understands what the numbers mean together.</strong>
              </div>
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#567565]/30 bg-[#254237]/40 text-lg font-bold text-[#c3d2cb]">AI</span>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              {outcomes.map(([index, title, copy]) => (
                <article key={title} className="rounded-[24px] border border-white/10 bg-black/20 p-5">
                  <span className="text-xs font-bold text-[#718f81]">{index}</span>
                  <strong className="mt-6 block text-xl font-semibold tracking-tight text-white">{title}</strong>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-400">{copy}</p>
                </article>
              ))}
            </div>

            <div className="mt-6 rounded-[24px] border border-[#476655]/25 bg-[#1b2d25] p-5 md:p-6">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8ea99c]">What the merchant sees</span>
              <strong className="mt-2 block text-xl font-semibold leading-snug md:text-2xl">“This creative is still winning. This product is running tight. Move the next budget increase here instead.”</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-16 border-y border-white/10 bg-[#0d100e] py-5" aria-label="Signals Northstar AI understands">
        <div className="ns-signal-marquee flex w-max items-center px-3">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center gap-3 pr-3" aria-hidden={copy === 1}>
              {signals.map((signal) => (
                <div key={`${copy}-${signal}`} className="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5">
                  <span className="h-2 w-2 rounded-full bg-[#557765]" />
                  <span className="whitespace-nowrap text-sm font-semibold text-zinc-300">{signal}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

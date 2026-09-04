import { Pill } from "./LandingPrimitives";

const integrations = [
  {
    mark: "S",
    name: "Shopify",
    label: "Launch core",
    headline: "Keep business truth anchored to the store.",
    copy: "Products, orders, refunds, collections, costs, and history coverage define the neutral commerce side of Stride V1.",
  },
  {
    mark: "M",
    name: "Meta Ads",
    label: "Launch core",
    headline: "Add provider-attributed paid-media evidence.",
    copy: "Campaigns, ad sets, ads, creatives, spend, delivery, and Meta-attributed actions remain explicitly labeled as provider evidence.",
  },
  {
    mark: "T",
    name: "TikTok Ads",
    label: "Secondary integration",
    headline: "Keep the existing connection available without making it a V1 dependency.",
    copy: "TikTok support can continue alongside the product, while Shopify + Meta define the launch decision-intelligence experience.",
  },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="bg-[#0b0b0c] py-24 text-white md:py-32" data-track-view="integrations_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
          <div>
            <Pill className="mb-6">Evidence sources</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[76px] lg:leading-[0.95]">Keep each source honest.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Stride connects the store and paid media without erasing the attribution boundary between them.</p>
          </div>

          <div className="grid gap-4">
            {integrations.map((integration) => (
              <article key={integration.name} className="group grid gap-6 rounded-[28px] border border-white/10 bg-white/[0.035] p-6 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.055] md:grid-cols-[auto_1fr_auto] md:items-center md:p-8">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-2xl font-black text-zinc-950">{integration.mark}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-3"><strong className="text-2xl font-semibold">{integration.name}</strong><span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400">{integration.label}</span></div>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-white md:text-2xl">{integration.headline}</h3>
                  <p className="mt-2 max-w-2xl text-base leading-relaxed text-zinc-400">{integration.copy}</p>
                </div>
                <span className="hidden text-3xl text-zinc-700 transition-transform group-hover:translate-x-1 md:block" aria-hidden="true">→</span>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-14 rounded-[28px] bg-[#00372e] p-7 md:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Stride V1</span>
          <strong className="mt-3 block text-2xl font-semibold md:text-3xl">Shopify business truth + Meta paid-media evidence + explicit Stride-derived findings.</strong>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70">Every number keeps its source. Cross-channel mappings keep their confidence. Missing history or optional permissions degrade the conclusion instead of breaking the core product.</p>
        </div>
      </div>
    </section>
  );
}

import { Pill } from "./LandingPrimitives";

const integrations = [
  {
    mark: "S",
    name: "Shopify",
    headline: "Know what is selling and what is running out.",
    copy: "Products, orders, revenue, locations, refunds, and inventory give Northstar AI the store picture.",
  },
  {
    mark: "M",
    name: "Meta Ads",
    headline: "See which campaigns and creatives are creating demand.",
    copy: "Campaign and creative performance enters the same AI decision layer as the products and inventory behind it.",
  },
  {
    mark: "T",
    name: "TikTok Ads",
    headline: "Understand another growth channel in the same place.",
    copy: "TikTok campaigns, ads, and creatives join the same Northstar AI view so budget decisions stay connected to the business.",
  },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="bg-[#0b0b0c] py-24 text-white md:py-32" data-track-view="integrations_view">
      <div className="mx-auto max-w-[1460px] px-6 lg:px-9">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-20">
          <div>
            <Pill className="mb-6">Your stack, connected</Pill>
            <h2 className="text-5xl font-bold tracking-[-0.06em] sm:text-6xl md:text-7xl lg:text-[76px] lg:leading-[0.95]">Keep the tools you already use.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Northstar AI sits between the store and the ad platforms, understands the data together, and turns it into one clearer next move.</p>
          </div>

          <div className="grid gap-4">
            {integrations.map((integration) => (
              <article key={integration.name} className="group grid gap-6 rounded-[28px] border border-white/10 bg-white/[0.035] p-6 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.055] md:grid-cols-[auto_1fr_auto] md:items-center md:p-8">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-2xl font-black text-zinc-950">{integration.mark}</span>
                <div>
                  <strong className="text-2xl font-semibold">{integration.name}</strong>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-white md:text-2xl">{integration.headline}</h3>
                  <p className="mt-2 max-w-2xl text-base leading-relaxed text-zinc-400">{integration.copy}</p>
                </div>
                <span className="hidden text-3xl text-zinc-700 transition-transform group-hover:translate-x-1 md:block" aria-hidden="true">→</span>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-14 rounded-[28px] bg-[#00372e] p-7 md:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Northstar AI</span>
          <strong className="mt-3 block text-2xl font-semibold md:text-3xl">One store. Multiple growth channels. One AI view of what deserves more.</strong>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70">Shopify, Meta Ads, and TikTok Ads feed the same decision layer so the AI can understand the business context instead of judging each dashboard in isolation.</p>
        </div>
      </div>
    </section>
  );
}

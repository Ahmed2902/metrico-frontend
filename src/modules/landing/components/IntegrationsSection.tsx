import { Pill } from "./LandingPrimitives";

const integrations = [
  {
    mark: "S",
    name: "Shopify",
    status: "Available",
    tone: "green" as const,
    headline: "Know what is selling and what is running out.",
    copy: "Products, orders, revenue, locations, refunds, and inventory give Northstar the store picture.",
  },
  {
    mark: "M",
    name: "Meta Ads",
    status: "Beta",
    tone: "blue" as const,
    headline: "See which campaigns and creatives are creating demand.",
    copy: "Bring paid performance into the same view so spend decisions are tied to the products behind them.",
  },
  {
    mark: "T",
    name: "TikTok Ads",
    status: "Coming next",
    tone: "violet" as const,
    headline: "Bring another growth channel into the same decision layer.",
    copy: "TikTok joins Northstar as the production integration rolls out end to end.",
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
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Northstar sits between the store and the ad platforms so you can make one better decision without replacing the systems already running the business.</p>
          </div>

          <div className="grid gap-4">
            {integrations.map((integration) => (
              <article key={integration.name} className="group grid gap-6 rounded-[28px] border border-white/10 bg-white/[0.035] p-6 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.055] md:grid-cols-[auto_1fr_auto] md:items-center md:p-8">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-2xl font-black text-zinc-950">{integration.mark}</span>
                <div>
                  <div className="flex flex-wrap items-center gap-3"><strong className="text-2xl font-semibold">{integration.name}</strong><Pill tone={integration.tone}>{integration.status}</Pill></div>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-white md:text-2xl">{integration.headline}</h3>
                  <p className="mt-2 max-w-2xl text-base leading-relaxed text-zinc-400">{integration.copy}</p>
                </div>
                <span className="hidden text-3xl text-zinc-700 transition-transform group-hover:translate-x-1 md:block" aria-hidden="true">→</span>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-14 rounded-[28px] bg-[#004c3f] p-7 md:p-9">
          <strong className="text-2xl font-semibold md:text-3xl">One store. Multiple growth channels. One view of what deserves more.</strong>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70">Platform labels stay honest to rollout status: Shopify is available, Meta is beta, and TikTok stays marked coming next until the full merchant workflow is production-ready.</p>
        </div>
      </div>
    </section>
  );
}

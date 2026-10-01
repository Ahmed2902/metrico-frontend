import { Pill } from "./LandingPrimitives";

const integrations = [
  {
    mark: "S",
    name: "Shopify",
    label: "Commerce truth",
    headline: "Keep business truth anchored to the store.",
    copy: "Products, orders, refunds, collections, costs, locations, and inventory define the commerce side of Stride's decision model.",
  },
  {
    mark: "M",
    name: "Meta Ads",
    label: "Paid media",
    headline: "Connect campaign-to-creative evidence.",
    copy: "Meta campaign, ad-set, ad, creative, spend, delivery, and attributed outcomes remain explicitly labeled as provider evidence.",
  },
  {
    mark: "T",
    name: "TikTok Ads",
    label: "Paid media",
    headline: "Bring TikTok into the same operating model.",
    copy: "Supported campaign, ad-group, ad, catalog, and performance evidence is normalized without inventing creative parity the provider does not expose.",
  },
  {
    mark: "G",
    name: "Google Ads",
    label: "Paid media",
    headline: "Analyze Google beside Shopify context.",
    copy: "Supported Google Ads account, campaign, group, asset, and daily performance evidence keeps customer, currency, and product-mapping boundaries intact.",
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
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400 md:text-xl">Stride connects Shopify with supported Meta, TikTok, and Google Ads evidence without erasing the boundary between store truth, provider attribution, and first-party storefront behavior.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {integrations.map((integration) => (
              <article key={integration.name} className="group rounded-[28px] border border-white/10 bg-white/[0.035] p-6 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.055] md:p-8">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-xl font-black text-zinc-950">{integration.mark}</span>
                <div className="mt-6">
                  <div className="flex flex-wrap items-center gap-3"><strong className="text-2xl font-semibold">{integration.name}</strong><span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400">{integration.label}</span></div>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-white md:text-2xl">{integration.headline}</h3>
                  <p className="mt-2 text-base leading-relaxed text-zinc-400">{integration.copy}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-14 rounded-[28px] bg-[#00372e] p-7 md:p-9">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Stride V1</span>
          <strong className="mt-3 block text-2xl font-semibold md:text-3xl">Shopify commerce truth + provider-scoped paid-media evidence + Stride Pixel behavior + deterministic decision intelligence.</strong>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/70">Every number keeps its source. Ambiguous mappings stay ambiguous, unsupported provider capabilities stay unavailable, and missing required evidence does not become factual zero.</p>
        </div>
      </div>
    </section>
  );
}

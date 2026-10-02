const integrations = [
  { mark: "S", name: "Shopify", copy: "Store, product, order, customer, and inventory context." },
  { mark: "M", name: "Meta Ads", copy: "Supported account, campaign, ad-set, ad, and creative performance." },
  { mark: "T", name: "TikTok Ads", copy: "Supported campaign, ad-group, ad, catalog, and performance data." },
  { mark: "G", name: "Google Ads", copy: "Supported account, campaign, group, asset, and performance data." },
] as const;

export function IntegrationsSection() {
  return (
    <section id="integrations" className="bg-[#fafaf8] py-20 text-[#17181b] md:py-24" data-track-view="integrations_view">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#536fd7]">Supported integrations</p>
          <h2 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">Bring store and advertising context into the same review.</h2>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-[#5f636a]">Stride connects Shopify with supported advertising channels. Availability can vary by provider capability and the accounts you authorize.</p>
        </div>

        <div className="mt-10 grid overflow-hidden rounded-2xl border border-[#dfe1e5] bg-white sm:grid-cols-2 lg:grid-cols-4">
          {integrations.map((integration, index) => (
            <article className={`p-7 lg:min-h-[210px] lg:p-8 ${index > 0 ? "sm:border-l sm:border-[#e7e8ea]" : ""} ${index === 2 ? "sm:border-l-0 lg:border-l" : ""} ${index > 1 ? "border-t border-[#e7e8ea] lg:border-t-0" : ""}`} key={integration.name}>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#dfe1e5] bg-[#f8f9fb] text-sm font-bold text-[#303238]" aria-hidden="true">{integration.mark}</div>
              <h3 className="mt-6 text-xl font-semibold tracking-[-0.02em]">{integration.name}</h3>
              <p className="mt-3 text-sm leading-6 text-[#5f636a]">{integration.copy}</p>
            </article>
          ))}
        </div>
        <p className="mt-5 text-sm leading-6 text-[#7a7e85]">Integration names identify connected platforms, not customer endorsements.</p>
      </div>
    </section>
  );
}

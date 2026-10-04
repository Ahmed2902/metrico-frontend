const integrations = ["Shopify", "Meta Ads", "TikTok Ads", "Google Ads", "Metrico Pixel"] as const;

export function IntegrationsSection() {
  const repeated = [...integrations, ...integrations];

  return (
    <section id="integrations" className="border-y border-black/[0.07] bg-white py-8 text-[#24282d]" data-track-view="integrations_view">
      <div className="mx-auto flex max-w-[1320px] items-center gap-8 overflow-hidden px-5 sm:px-6 lg:px-8">
        <p className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#646b74]">Connected data from</p>
        <div className="public-marquee min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          <div className="public-marquee-track flex items-center gap-10 pr-10">
            {repeated.map((name, index) => (
              <div className="flex shrink-0 items-center gap-3" key={`${name}-${index}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-[#355cde]" aria-hidden="true" />
                <span className="text-base font-semibold tracking-[-0.02em] text-[#303239]">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-[1320px] px-5 text-xs leading-5 text-[#646b74] sm:px-6 lg:px-8">Recommendations stay under merchant control. Platform names identify supported connections and do not imply endorsement.</p>
    </section>
  );
}

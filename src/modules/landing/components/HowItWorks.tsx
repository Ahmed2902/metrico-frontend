const steps = [
  {
    title: "Install through Shopify",
    copy: "Start from your Shopify store instead of creating a separate Metrico account. Billing and launch stay inside the Shopify flow.",
  },
  {
    title: "Connect the evidence you want Metrico to use",
    copy: "Authorize supported ad accounts and storefront signals. Provider-specific capabilities stay explicit instead of being flattened into one fake model.",
  },
  {
    title: "Review what changed and decide what happens next",
    copy: "Open the campaign, product, or storefront evidence behind the recommendation. Metrico explains; the merchant decides.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-[#f7f6f2] px-5 py-32 text-[#24282d] sm:px-6 md:py-40 lg:py-48">
      <div className="mx-auto grid max-w-[1320px] gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-24">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <h2 className="max-w-xl text-4xl font-semibold leading-[1.01] tracking-[-0.055em] sm:text-5xl md:text-6xl">Useful on day one. Still understandable six months later.</h2>
          <p className="mt-6 max-w-lg text-lg leading-8 text-[#686c74]">The setup path is deliberately short, and the product keeps every source visible after the initial connection.</p>
        </div>

        <div className="border-t border-black/[0.1]">
          {steps.map((step, index) => (
            <article className="grid gap-6 border-b border-black/[0.1] py-9 sm:grid-cols-[86px_1fr] sm:gap-8 sm:py-11" key={step.title}>
              <span className="text-3xl font-semibold tracking-[-0.05em] text-[#646b74]">0{index + 1}</span>
              <div>
                <h3 className="max-w-xl text-2xl font-semibold leading-tight tracking-[-0.035em] md:text-3xl">{step.title}</h3>
                <p className="mt-4 max-w-2xl text-base leading-7 text-[#686c74]">{step.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

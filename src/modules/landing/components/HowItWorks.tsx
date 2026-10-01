const steps = [
  ["01", "Install through Shopify", "Start from your Shopify store instead of creating a separate Stride account."],
  ["02", "Connect supported ad accounts", "Authorize the advertising channels and accounts you want Stride to review."],
  ["03", "Review performance and recommendations", "Inspect what changed, open the relevant product or campaign, and decide what you want to do next."],
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-white py-20 text-[#202124] md:py-28">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
          <div>
            <p className="text-sm font-semibold text-[#4668d8]">How it works</p>
            <h2 className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">From Shopify install to a useful review.</h2>
          </div>
          <div className="border-t border-[#d9d9d4]">
            {steps.map(([index, title, copy]) => (
              <article className="grid gap-4 border-b border-[#d9d9d4] py-7 sm:grid-cols-[72px_1fr]" key={title}>
                <span className="text-sm font-semibold text-[#9a9ca1]">{index}</span>
                <div><h3 className="text-xl font-semibold tracking-[-0.02em]">{title}</h3><p className="mt-3 max-w-2xl text-base leading-7 text-[#595d64]">{copy}</p></div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

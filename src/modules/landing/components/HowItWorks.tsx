const steps = [
  { title: "Start inside Shopify", copy: "Install Metrico and open it from your store. Shopify handles your app subscription." },
  { title: "Connect your ad accounts", copy: "Connect Meta Ads, TikTok Ads or Google Ads (Beta) for read-only reporting, and choose where purchases are sent: TikTok and Meta." },
  { title: "Find your next move", copy: "Review profit, stock, campaigns and visitor journeys together. Every recommendation leads back to its evidence and stays under your control." },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="lp-how">
      <div className="lp-container">
        <header className="lp-section-head" data-reveal>
          <p className="lp-eyebrow">02 — HOW IT WORKS</p>
          <h2>From connection to a clearer <em>decision</em>.</h2>
        </header>
        <ol className="lp-steps">
          {steps.map((step, index) => (
            <li key={step.title} data-reveal>
              <span className="lp-step-num" aria-hidden="true">0{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

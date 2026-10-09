const steps = [
  { title: "Start inside Shopify", copy: "Install Metrico and open it from your store. Shopify handles your app subscription." },
  { title: "Connect your ad accounts", copy: "Choose your channels, turn on storefront tracking and enable consented server-side event sharing. Review ad reporting alongside your Shopify sales." },
  { title: "Find your next move", copy: "Review campaigns, product demand and customer journeys together. Every recommendation leads back to the evidence. Recommendations stay under merchant control." },
] as const;
export function HowItWorks() {
  return (
    <section id="how-it-works" className="metrico-how">
      <div className="metrico-public-container">
        <h2>From connection to a clearer decision.</h2>
        <ol>{steps.map((step, index) => (
          <li key={step.title}><span aria-hidden="true">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.copy}</p></div></li>
        ))}</ol>
      </div>
    </section>
  );
}

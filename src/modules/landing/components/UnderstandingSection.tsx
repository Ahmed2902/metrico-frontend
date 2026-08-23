const layers = [
  {
    index: "01",
    label: "STORE",
    title: "Shopify operating truth",
    copy: "The facts that define what the business can actually sell and fulfill.",
    items: ["Products & variants", "Inventory & locations", "Orders & refunds", "Revenue & sales velocity", "Incoming stock"],
  },
  {
    index: "02",
    label: "ACQUISITION",
    title: "Paid-demand structure",
    copy: "The hierarchy and economics behind the demand you are paying to create.",
    items: ["Campaigns", "Ad sets / ad groups", "Ads", "Spend & conversions", "Objectives, bidding & attribution"],
  },
  {
    index: "03",
    label: "CREATIVE",
    title: "What earns attention",
    copy: "The asset-level signals that explain why one ad may be working better than another.",
    items: ["Image & video", "Copy & CTA", "CTR / CPM / frequency", "Video retention", "Creative fatigue"],
  },
  {
    index: "04",
    label: "CONTEXT",
    title: "Northstar decision context",
    copy: "The layer that turns disconnected metrics into a business-aware recommendation.",
    items: ["Product mapping", "Inventory runway", "Demand forecast", "Signal maturity", "Mapping confidence & risk"],
  },
] as const;

export function UnderstandingSection() {
  return (
    <section id="product" className="nl-understanding" data-track-view="product_understanding_view">
      <div className="container-landing">
        <header className="nl-section-head nl-section-head-dark">
          <p className="landing-kicker"><i /> What Northstar understands</p>
          <h2>Not another dashboard.<br /><span>The context connecting all of them.</span></h2>
          <p>Northstar is built around the relationship between store operations, paid acquisition, creative performance, and the constraints that determine whether more demand is actually good for the business.</p>
        </header>
        <div className="nl-understanding-grid">
          {layers.map((layer) => (
            <article key={layer.label}>
              <div className="nl-card-index"><span>{layer.index}</span><b>{layer.label}</b></div>
              <h3>{layer.title}</h3>
              <p>{layer.copy}</p>
              <ul>{layer.items.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          ))}
        </div>
        <div className="nl-understanding-result">
          <span>ONE OPERATING PICTURE</span>
          <strong>What sold → what drove it → what can support more → what should change next.</strong>
        </div>
      </div>
    </section>
  );
}

const steps = [
  ["01", "Commerce", "What actually sold, what is available, and what is changing in the store."],
  ["02", "Advertising", "Which campaigns, ad groups, ads, and creatives are creating paid demand."],
  ["03", "Forecast", "How recent demand and paid pressure change expected inventory runway."],
  ["04", "Risk", "Whether signal quality, learning state, mapping confidence, or stock limits the decision."],
  ["05", "Recommendation", "Where to scale, hold, reduce, pause, test, or simply collect more data."],
] as const;

export function DecisionSystem() {
  return (
    <section id="how-it-works" className="nl-decision-system" data-track-view="decision_system_view">
      <div className="container-landing">
        <header className="nl-section-head">
          <p className="landing-kicker landing-kicker-green"><i /> From fragmented data to one decision</p>
          <h2>Shopify tells you what happened.<br /><span>Ad platforms tell you what they influenced.</span></h2>
          <p>Northstar keeps those truths separate, then connects them only when the evidence is strong enough to support a business decision.</p>
        </header>
        <div className="nl-truth-grid">
          <article><span>SHOPIFY SAYS</span><strong>This product is selling faster.</strong><p>Orders, refunds, locations, availability, sales velocity, and incoming stock describe the operating reality.</p></article>
          <article><span>META / TIKTOK SAY</span><strong>This campaign is acquiring efficiently.</strong><p>Spend, attributed conversions, ROAS, objectives, learning, bidding, and creative signals describe paid acquisition.</p></article>
          <article className="nl-truth-question"><span>NORTHSTAR ASKS</span><strong>Should you actually spend more?</strong><p>Efficiency matters, but so do stock runway, signal maturity, mapping confidence, replenishment timing, and the cost of changing delivery.</p></article>
        </div>
        <div className="nl-reasoning-rail" aria-label="Northstar reasoning path">
          {steps.map(([index, title, copy], stepIndex) => (
            <article key={title}>
              <div><span>{index}</span><i aria-hidden="true" /></div>
              <strong>{title}</strong>
              <p>{copy}</p>
              {stepIndex < steps.length - 1 ? <b aria-hidden="true">→</b> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

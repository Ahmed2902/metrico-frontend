const campaignFacts = [
  ["Objective", "Sales"],
  ["Optimization", "Purchase"],
  ["Delivery", "Active"],
  ["Learning", "Stable"],
  ["Spend", "EGP 1,950/day"],
  ["ROAS", "4.2×"],
  ["Budget owner", "Campaign"],
  ["7d purchases", "31"],
] as const;

export function CampaignIntelligence() {
  return (
    <section className="nl-campaign-section" data-track-view="campaign_intelligence_view">
      <div className="container-landing nl-two-column-section">
        <div className="nl-section-copy">
          <p className="landing-kicker landing-kicker-green"><i /> Campaign intelligence</p>
          <h2>Understand the campaign before changing the budget.</h2>
          <p>Northstar is designed to judge paid performance in context. A high ROAS is useful evidence, but it is not enough on its own to justify a budget increase.</p>
          <div className="nl-bullet-principles">
            <span><i /> Understand the level that actually owns the budget.</span>
            <span><i /> Respect learning state and recent optimization signal.</span>
            <span><i /> Read objective, bid strategy, attribution, and delivery together.</span>
            <span><i /> Connect the campaign to the products it is actually promoting.</span>
          </div>
        </div>

        <div className="nl-campaign-console" aria-label="Illustrative campaign intelligence card">
          <div className="nl-console-top">
            <div><span>META · CAMPAIGN</span><strong>Cloud Runner · Broad Prospecting</strong></div>
            <b>ELIGIBLE TO EVALUATE</b>
          </div>
          <div className="nl-campaign-facts">
            {campaignFacts.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </div>
          <div className="nl-campaign-context">
            <span>WHY THIS MATTERS</span>
            <strong>Good performance does not automatically mean “scale.”</strong>
            <p>The campaign has enough recent signal to inspect, but the final investment decision still depends on product mapping, inventory runway, replenishment timing, and business constraints.</p>
          </div>
          <div className="nl-confidence-row">
            <span><i className="is-good" /> Signal maturity <b>Healthy</b></span>
            <span><i className="is-good" /> Mapping confidence <b>High</b></span>
            <span><i /> Inventory risk <b>Elevated</b></span>
          </div>
        </div>
      </div>
    </section>
  );
}

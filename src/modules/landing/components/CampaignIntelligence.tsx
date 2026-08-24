const outcomes = [
  ["Protect margin", "Don’t scale a campaign into a stockout or fulfillment problem."],
  ["Move budget faster", "See which product can absorb more demand before the opportunity disappears."],
  ["Avoid bad cuts", "Know when performance is strong enough to hold instead of reacting to short-term noise."],
] as const;

const allocation = [
  { label: "Cloud Runner", meta: "Strong demand · 6.8d cover", action: "Reduce", value: "−18%", tone: "reduce" },
  { label: "Trail Pro", meta: "Healthy demand · 28d cover", action: "Scale", value: "+14%", tone: "scale" },
] as const;

export function CampaignIntelligence() {
  return (
    <section className="nl-campaign-section nl-outcome-campaign" data-track-view="campaign_intelligence_view">
      <div className="container-landing">
        <header className="nl-campaign-outcome-head">
          <p className="landing-kicker"><i /> Smarter budget allocation</p>
          <h2>Put more money behind the products that can actually support it.</h2>
          <p>Northstar connects ad performance to the business behind it, so a winning campaign becomes a better investment decision — not just another green number in Ads Manager.</p>
        </header>

        <div className="nl-campaign-showcase">
          <div className="nl-campaign-visual" aria-label="Illustrative Northstar budget allocation recommendation">
            <div className="nl-campaign-visual-top">
              <div>
                <span>NORTHSTAR / BUDGET OPPORTUNITY</span>
                <strong>Move budget toward the safer winner.</strong>
              </div>
              <b>ILLUSTRATIVE</b>
            </div>

            <div className="nl-budget-shift">
              {allocation.map((item) => (
                <article className={`is-${item.tone}`} key={item.label}>
                  <div className="nl-budget-product">
                    <div className="nl-budget-thumb" aria-hidden="true"><span /></div>
                    <div><strong>{item.label}</strong><small>{item.meta}</small></div>
                  </div>
                  <div className="nl-budget-action"><span>{item.action}</span><strong>{item.value}</strong></div>
                </article>
              ))}
              <div className="nl-budget-arrow" aria-hidden="true">→</div>
            </div>

            <div className="nl-campaign-proof-row">
              <span><b>4.2×</b> ROAS remains strong</span>
              <span><b>31</b> attributed purchases</span>
              <span><b>High</b> product mapping confidence</span>
              <span><b>Stable</b> optimization signal</span>
            </div>

            <div className="nl-campaign-bottom-line">
              <span>THE OUTCOME</span>
              <strong>Keep the demand. Change where the next dollar goes.</strong>
            </div>
          </div>

          <aside className="nl-campaign-benefits">
            {outcomes.map(([title, copy], index) => (
              <article key={title}>
                <span>0{index + 1}</span>
                <div><strong>{title}</strong><p>{copy}</p></div>
              </article>
            ))}
          </aside>
        </div>
      </div>
    </section>
  );
}

const creatives = [
  {
    name: "UGC · Hook 03",
    type: "WINNER",
    action: "KEEP",
    result: "Keep the creative. Inventory is the constraint.",
    metric: "4.8× ROAS",
    detail: "Strong attention · healthy conversion signal",
    tone: "winner",
  },
  {
    name: "Product Demo 07",
    type: "FATIGUING",
    action: "REFRESH",
    result: "The product is healthy. The creative needs new attention.",
    metric: "4.7 frequency",
    detail: "CTR falling · video completion weakening",
    tone: "fatigue",
  },
  {
    name: "Founder Story 02",
    type: "PROMISING",
    action: "TEST MORE",
    result: "Good early signal. Earn confidence before scaling.",
    metric: "38% completion",
    detail: "Fresh audience · promising efficiency",
    tone: "test",
  },
] as const;

export function CreativeIntelligence() {
  return (
    <section className="nl-creative-section nl-outcome-creative" data-track-view="creative_intelligence_view">
      <div className="container-landing">
        <header className="nl-creative-outcome-head">
          <p className="landing-kicker"><i /> Creative intelligence</p>
          <h2>Know what to keep, what to refresh, and what deserves another test.</h2>
          <p>Northstar separates creative quality from product constraints, so you don’t kill a winning ad because inventory is tight — or keep feeding spend to a tired asset just because the product can take more demand.</p>
        </header>

        <div className="nl-creative-showcase">
          {creatives.map((creative, index) => (
            <article className={`is-${creative.tone}`} key={creative.name}>
              <div className="nl-creative-media" aria-hidden="true">
                <span className="nl-creative-index">0{index + 1}</span>
                {creative.tone === "winner" ? <UGCVisual /> : creative.tone === "fatigue" ? <ProductDemoVisual /> : <FounderVisual />}
                <b>{creative.type}</b>
              </div>
              <div className="nl-creative-result">
                <div className="nl-creative-result-top">
                  <div><span>{creative.type}</span><strong>{creative.name}</strong></div>
                  <b>{creative.action}</b>
                </div>
                <div className="nl-creative-highlight"><strong>{creative.metric}</strong><span>{creative.detail}</span></div>
                <p>{creative.result}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="nl-creative-takeaway">
          <span>ONE CLEAR ANSWER</span>
          <strong>Is the problem the creative, the product, or simply not enough evidence yet?</strong>
          <p>Northstar keeps those answers separate so your next move is easier to trust.</p>
        </div>
      </div>
    </section>
  );
}

function UGCVisual() {
  return (
    <div className="nl-premium-ad nl-premium-ugc">
      <div className="nl-premium-person"><i /><b /></div>
      <div className="nl-premium-copy">
        <span>PAID SOCIAL · UGC</span>
        <strong>“These sold out last time.”</strong>
        <p>Cloud Runner · Black</p>
        <button type="button" tabIndex={-1}>Shop now</button>
      </div>
      <div className="nl-premium-play">▶</div>
    </div>
  );
}

function ProductDemoVisual() {
  return (
    <div className="nl-premium-ad nl-premium-demo">
      <div className="nl-premium-demo-stage">
        <span>PRODUCT DEMO</span>
        <div className="nl-premium-shoe"><i /><i /><i /></div>
        <strong>Cloud Runner</strong>
      </div>
      <div className="nl-premium-repeat">
        <span>Seen by audience</span>
        <strong>4.7×</strong>
        <small>Frequency rising</small>
      </div>
    </div>
  );
}

function FounderVisual() {
  return (
    <div className="nl-premium-ad nl-premium-founder">
      <div className="nl-premium-founder-copy">
        <span>NEW CONCEPT</span>
        <strong>Why we built this shoe.</strong>
        <p>Founder story · first test</p>
        <b>38% watched to completion</b>
      </div>
      <div className="nl-premium-founder-person"><i /><b /></div>
      <div className="nl-premium-play">▶</div>
    </div>
  );
}

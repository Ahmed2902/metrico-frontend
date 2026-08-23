const creatives = [
  {
    name: "UGC · Hook 03",
    type: "WINNING ASSET",
    action: "KEEP",
    metrics: [["ROAS", "4.8×"], ["CTR", "2.1%"], ["Frequency", "2.3"], ["Video 100%", "31%"]],
    note: "Strong response. Inventory, not the asset, is the current constraint.",
  },
  {
    name: "Product Demo 07",
    type: "FATIGUE SIGNAL",
    action: "REFRESH",
    metrics: [["ROAS", "2.1×"], ["CTR", "0.9%"], ["Frequency", "4.7"], ["Video 100%", "12%"]],
    note: "Efficiency and attention are weakening while frequency rises.",
  },
  {
    name: "Founder Story 02",
    type: "TEST CANDIDATE",
    action: "TEST MORE",
    metrics: [["ROAS", "3.9×"], ["CTR", "1.8%"], ["Frequency", "1.7"], ["Video 100%", "38%"]],
    note: "Promising quality with room to collect more conversion evidence.",
  },
] as const;

export function CreativeIntelligence() {
  return (
    <section className="nl-creative-section" data-track-view="creative_intelligence_view">
      <div className="container-landing">
        <header className="nl-section-head nl-section-head-dark">
          <p className="landing-kicker"><i /> Creative intelligence</p>
          <h2>Know whether the problem is the ad,<br /><span>the offer, or the inventory.</span></h2>
          <p>Creative performance deserves its own diagnosis. A winning asset does not become a bad asset because its product is low on stock, and a stock-safe product does not make a fatigued creative worth scaling.</p>
        </header>
        <div className="nl-creative-grid">
          {creatives.map((creative, index) => (
            <article key={creative.name}>
              <div className="nl-creative-preview" aria-hidden="true">
                <span>0{index + 1}</span>
                <div><i /><i /><i /></div>
                <b>{creative.type}</b>
              </div>
              <div className="nl-creative-card-head"><div><span>{creative.type}</span><strong>{creative.name}</strong></div><b>{creative.action}</b></div>
              <dl>{creative.metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
              <p>{creative.note}</p>
            </article>
          ))}
        </div>
        <div className="nl-creative-principle">
          <span>THE DISTINCTION</span>
          <strong>Keep the winning creative. Reduce pressure on the constrained product. Reallocate incremental budget somewhere safer.</strong>
        </div>
      </div>
    </section>
  );
}

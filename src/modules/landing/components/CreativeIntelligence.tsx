type CreativeVisual = "ugc" | "demo" | "founder";

const creatives = [
  {
    name: "UGC · Hook 03",
    type: "WINNING ASSET",
    action: "KEEP",
    visual: "ugc" as CreativeVisual,
    metrics: [["ROAS", "4.8×"], ["CTR", "2.1%"], ["Frequency", "2.3"], ["Video 100%", "31%"]],
    note: "Strong response. Inventory, not the asset, is the current constraint.",
  },
  {
    name: "Product Demo 07",
    type: "FATIGUE SIGNAL",
    action: "REFRESH",
    visual: "demo" as CreativeVisual,
    metrics: [["ROAS", "2.1×"], ["CTR", "0.9%"], ["Frequency", "4.7"], ["Video 100%", "12%"]],
    note: "Efficiency and attention are weakening while frequency rises.",
  },
  {
    name: "Founder Story 02",
    type: "TEST CANDIDATE",
    action: "TEST MORE",
    visual: "founder" as CreativeVisual,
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
              <CreativePreview visual={creative.visual} index={index} type={creative.type} />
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

function CreativePreview({ visual, index, type }: { visual: CreativeVisual; index: number; type: string }) {
  return (
    <div className={`nl-creative-preview nl-ad-preview is-${visual}`}>
      <span className="nl-ad-preview-index">0{index + 1}</span>
      <div className="nl-ad-canvas">
        {visual === "ugc" ? <UgcPreview /> : null}
        {visual === "demo" ? <ProductDemoPreview /> : null}
        {visual === "founder" ? <FounderPreview /> : null}
      </div>
      <b>{type}</b>
    </div>
  );
}

function UgcPreview() {
  return (
    <div className="nl-ugc-frame" aria-label="Example UGC video ad for Cloud Runner">
      <div className="nl-ugc-portrait" aria-hidden="true">
        <span className="nl-portrait-head" />
        <span className="nl-portrait-body" />
        <span className="nl-play-button">▶</span>
      </div>
      <div className="nl-ugc-copy">
        <span className="nl-ad-channel">META · REELS · UGC</span>
        <strong>“I wore these for 12 hours.”</strong>
        <p>Fast testimonial hook with the product visible in the first seconds.</p>
        <div><span>Cloud Runner</span><b>SHOP NOW</b></div>
      </div>
    </div>
  );
}

function ProductDemoPreview() {
  return (
    <div className="nl-demo-frame" aria-label="Example repeated product demo ad showing fatigue">
      <div className="nl-demo-product">
        <span className="nl-ad-channel">PRODUCT DEMO · 00:08</span>
        <svg viewBox="0 0 240 120" role="img" aria-label="Stylized Cloud Runner shoe">
          <path d="M28 72c22-4 38-16 55-39l43 17c18 8 30 15 46 18l39 7c11 2 18 8 18 16v6H37c-12 0-19-7-19-15 0-5 3-8 10-10Z" />
          <path d="M42 85h170" />
          <path d="m88 42 18 33M111 48l17 27M137 56l13 21" />
        </svg>
        <strong>CLOUD RUNNER</strong>
      </div>
      <div className="nl-demo-copy">
        <span>REPEATED 11× / 7 DAYS</span>
        <strong>Same opening frame. Less attention.</strong>
        <p>Frequency is rising while CTR and completion are falling.</p>
        <b>FREQUENCY 4.7</b>
      </div>
    </div>
  );
}

function FounderPreview() {
  return (
    <div className="nl-founder-frame" aria-label="Example founder story creative ready for more testing">
      <div className="nl-founder-portrait" aria-hidden="true">
        <span className="nl-portrait-head" />
        <span className="nl-portrait-body" />
        <span className="nl-founder-caption">FOUNDER · 00:21</span>
      </div>
      <div className="nl-founder-copy">
        <span className="nl-ad-channel">NEW CONCEPT · STORY</span>
        <strong>“Why we built Cloud Runner.”</strong>
        <p>Fresh narrative, strong completion, not enough conversion volume yet.</p>
        <div><span>Early signal</span><b>TEST MORE</b></div>
      </div>
    </div>
  );
}

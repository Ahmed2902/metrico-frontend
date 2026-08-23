import { TrackedLink } from "./TrackedLink";

const useCases = [
  ["SCALE", "Back the winner", "Healthy inventory runway and efficient paid demand support more spend."],
  ["HOLD", "Keep the balance", "Campaign efficiency and inventory coverage are aligned. Keep learning without forcing a change."],
  ["REDUCE", "Protect the runway", "Demand is accelerating faster than stock can safely support before replenishment."],
  ["PAUSE", "Stop buying a stockout", "Inventory is the immediate constraint. Avoid paying to create demand you cannot fulfill."],
] as const;

const faqs = [
  ["Does Northstar change my ads automatically?", "No. Recommendations are read-only by default. Northstar explains the evidence behind SCALE, HOLD, REDUCE, and PAUSE so the merchant stays in control."],
  ["Which ad platforms are part of the product?", "The paid-demand roadmap covers Meta Ads and TikTok Ads. Each provider remains clearly labeled until its sync, mapping, and recommendation pipeline is live."],
  ["Do you understand campaigns or only products?", "The decision model is designed to reason across products, campaigns, ad sets or groups, ads, and creatives. It can compare where budget is working, what inventory sits behind that demand, and where incremental spend is safer."],
  ["What does creative intelligence mean?", "Northstar is designed to surface creative-level performance, fatigue, efficiency, promoted-product mapping, and the inventory context behind that creative so a strong asset is not judged in isolation."],
  ["How do you map ads to products?", "Provider data is joined to Shopify product, variant, URL, catalog, and promoted-object evidence. Ambiguous mappings should stay visible instead of being silently guessed."],
  ["Can I disconnect my data?", "Yes. Provider access and data-handling controls are part of the integration model, and the public security page documents the current boundaries."],
];

export function CommercialSections() {
  return (
    <>
      <section className="commercial-integrations" aria-labelledby="integrations-title">
        <div className="container-landing">
          <header className="commercial-section-head">
            <p className="landing-kicker landing-kicker-green"><i /> One operating picture</p>
            <h2 id="integrations-title">Connect supply truth to the demand you are paying for.</h2>
            <p>Northstar is designed to understand what is selling, what is in stock, which campaigns are driving demand, and which creatives deserve more or less investment.</p>
          </header>
          <div className="integration-logic-grid">
            <article>
              <span className="commercial-source-mark">S</span>
              <div><small>COMMERCE SOURCE</small><strong>Shopify</strong><p>Products · variants · inventory · locations · orders · refunds · sales velocity</p></div>
            </article>
            <div className="integration-plus">+</div>
            <article>
              <span className="commercial-source-mark">M</span>
              <div><small>PAID DEMAND</small><strong>Meta Ads</strong><p>Campaigns · ad sets · ads · spend · ROAS · conversions · creatives</p></div>
            </article>
            <div className="integration-plus">+</div>
            <article>
              <span className="commercial-source-mark">T</span>
              <div><small>PAID DEMAND</small><strong>TikTok Ads</strong><p>Campaigns · ad groups · ads · spend · ROAS · conversions · creatives</p></div>
            </article>
          </div>
          <div className="integration-result-card"><span>NORTHSTAR</span><strong>Forecast → risk → investment decision</strong><p>Decide what product, campaign, and creative can safely absorb the next pound or dollar of spend.</p></div>
        </div>
      </section>

      <section id="how-it-works" className="commercial-how">
        <div className="container-landing">
          <header className="commercial-section-head">
            <p className="landing-kicker landing-kicker-green"><i /> How it works</p>
            <h2>Three layers. One clearer investment decision.</h2>
          </header>
          <div className="how-grid">
            <article><span>01</span><strong>Understand supply</strong><p>Normalize Shopify inventory, sales velocity, incoming stock, locations, refunds, and product history.</p></article>
            <article><span>02</span><strong>Understand paid demand</strong><p>Read Meta and TikTok campaign structure, spend, efficiency, promoted products, and creative performance instead of treating ROAS as the whole story.</p></article>
            <article><span>03</span><strong>Allocate with context</strong><p>Compare forecasted demand with stock runway, then surface SCALE, HOLD, REDUCE, or PAUSE with explainable evidence.</p></article>
          </div>
        </div>
      </section>

      <section id="use-cases" className="commercial-use-cases">
        <div className="container-landing">
          <header className="commercial-section-head commercial-section-head-light">
            <p className="landing-kicker"><i /> Campaign + creative intelligence</p>
            <h2>Know what deserves the next unit of budget.</h2>
            <p>A high-performing campaign can still be the wrong place to invest if the promoted product is about to run out. A strong creative can still deserve continued use even when budget should move elsewhere.</p>
          </header>
          <div className="use-case-grid">
            {useCases.map(([label, title, copy]) => <article key={label} className={`use-case-${label.toLowerCase()}`}><span>{label}</span><strong>{title}</strong><p>{copy}</p></article>)}
          </div>
          <div className="creative-intelligence-card">
            <div><span>CREATIVE INTELLIGENCE</span><h3>Separate creative quality from inventory constraints.</h3></div>
            <div className="creative-metrics"><span><small>HOOK</small><strong>UGC 03</strong></span><span><small>ROAS</small><strong>4.8×</strong></span><span><small>FATIGUE</small><strong>Rising</strong></span><span><small>PRODUCT COVER</small><strong>6.8d</strong></span></div>
            <p>Example: keep the winning asset in rotation, reduce pressure on the constrained SKU, and move incremental budget toward a mapped product with healthier coverage.</p>
          </div>
        </div>
      </section>

      <section id="pricing" className="commercial-pricing">
        <div className="container-landing">
          <header className="commercial-section-head">
            <p className="landing-kicker landing-kicker-green"><i /> Pricing</p>
            <h2>Start with the same intelligence. Scale the operating limits.</h2>
            <p>Core decision intelligence stays in both plans. Final launch pricing and usage limits should be locked before general availability rather than invented on the marketing page.</p>
          </header>
          <div className="pricing-grid">
            <article>
              <div><span>STARTER</span><h3>Starter</h3><p>For growing Shopify stores beginning to connect inventory and paid acquisition.</p></div>
              <strong className="pricing-status">Early access</strong>
              <ul><li>Shopify operating data</li><li>Meta + TikTok connection as providers become live</li><li>Product and inventory forecasting</li><li>Campaign + creative intelligence</li><li>SCALE / HOLD / REDUCE / PAUSE</li><li>Recommendation history</li></ul>
              <TrackedLink href="/signup" className="landing-button landing-button-dark" event="integration_cta_click" properties={{ origin: "pricing_starter" }}>Start with Starter <span aria-hidden="true">↗</span></TrackedLink>
            </article>
            <article className="pricing-featured">
              <div><span>GROWTH</span><h3>Growth</h3><p>For performance teams operating larger catalogs, more paid spend, and more data volume.</p></div>
              <strong className="pricing-status">Early access</strong>
              <ul><li>Everything in Starter</li><li>Higher SKU, order, and history limits</li><li>Multiple ad accounts</li><li>More frequent forecast refresh</li><li>Advanced campaign allocation views</li><li>Priority support</li></ul>
              <TrackedLink href="/signup" className="landing-button landing-button-light" event="integration_cta_click" properties={{ origin: "pricing_growth" }}>Start with Growth <span aria-hidden="true">↗</span></TrackedLink>
            </article>
          </div>
        </div>
      </section>

      <section id="faq" className="commercial-faq">
        <div className="container-landing commercial-faq-grid">
          <header className="commercial-section-head"><p className="landing-kicker landing-kicker-green"><i /> FAQ</p><h2>Questions merchants will ask before connecting data.</h2></header>
          <div className="faq-list">
            {faqs.map(([question, answer]) => <details key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}
          </div>
        </div>
      </section>
    </>
  );
}

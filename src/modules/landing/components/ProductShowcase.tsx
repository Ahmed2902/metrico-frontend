export function ProductShowcase() {
  return (
    <section id="product" className="product-reveal-section">
      <div className="container-cinematic product-reveal-heading">
        <div>
          <p className="cinematic-kicker dark"><i /> Built where merchants already work</p>
          <h2>Complex decisions.<br /><span>Quiet interface.</span></h2>
        </div>
        <p>
          See the products that need attention, why the recommendation changed, and the next move Northstar suggests without digging through separate inventory and advertising dashboards.
        </p>
      </div>

      <div className="container-cinematic shopify-preview-wrap">
        <div className="shopify-preview" aria-label="Illustrative Northstar experience inside a Shopify-style admin shell">
          <div className="shopify-preview-topbar">
            <div className="shopify-preview-wordmark"><span>◩</span><strong>shopify</strong></div>
            <div className="shopify-preview-search"><span>⌕</span> Search <kbd>⌘ K</kbd></div>
            <div className="shopify-preview-account"><span>◌</span><span className="preview-avatar">TF</span><strong>Threshold Footwear</strong></div>
          </div>

          <aside className="shopify-preview-sidebar">
            <strong className="preview-app-name"><span className="preview-northstar-mark">◆</span> Northstar</strong>
            <nav>
              <span>Activity</span>
              <span>Catalog</span>
              <span>Inventory</span>
              <span>Advertising</span>
              <span className="active">Decisions <b>3</b></span>
              <span>Analytics</span>
              <span>Integrations</span>
              <span>Settings</span>
            </nav>
          </aside>

          <main className="shopify-preview-main">
            <section className="preview-intelligence-header">
              <div className="preview-header-icon">◆</div>
              <div>
                <span>STORE INTELLIGENCE</span>
                <h3>3 decisions need your attention.</h3>
                <p>Prioritized by inventory pressure, paid demand, and expected commercial impact.</p>
              </div>
              <div className="preview-health-score"><strong>87</strong><span>Decision confidence</span><small>High signal quality</small></div>
            </section>

            <div className="preview-tabs"><span className="active">Overview</span><span>Recommendations <b>3</b></span><span>Forecast</span><span>Inventory</span><span>Advertising</span></div>

            <section className="preview-win-loop">
              <div className="preview-loop-copy"><strong>How the decision changes</strong><span>Observe → forecast → assess risk → recommend</span></div>
              <div className="preview-loop-steps" aria-hidden="true">
                <div><i>01</i><span>AD SPEND</span><strong>+24%</strong></div>
                <b>→</b>
                <div><i>02</i><span>DEMAND</span><strong>+17%</strong></div>
                <b>→</b>
                <div><i>03</i><span>STOCKOUT</span><strong>6.8d</strong></div>
                <b>→</b>
                <div className="decision"><i>04</i><span>ACTION</span><strong>−18%</strong></div>
              </div>
            </section>

            <div className="preview-main-grid">
              <section className="preview-card preview-priority-list">
                <div className="preview-card-head"><div><span>REQUIRES ATTENTION</span><strong>Today&apos;s decisions</strong></div><button type="button">View all</button></div>
                <div className="preview-decision-row">
                  <span className="preview-risk-dot high">↓</span>
                  <div><strong>Reduce Meta spend on Cloud Runner / Black</strong><small>Demand is outrunning 6.8 days of remaining cover.</small></div>
                  <span className="preview-impact"><small>RECOMMENDED</small><strong>−18%</strong></span>
                  <button type="button">Review →</button>
                </div>
                <div className="preview-decision-row">
                  <span className="preview-risk-dot good">↑</span>
                  <div><strong>Scale Trail Pro / Sand</strong><small>Healthy coverage with rising forecast demand.</small></div>
                  <span className="preview-impact"><small>RECOMMENDED</small><strong>+14%</strong></span>
                  <button type="button">Review →</button>
                </div>
                <div className="preview-decision-row">
                  <span className="preview-risk-dot medium">→</span>
                  <div><strong>Hold Performance Cap campaign</strong><small>Efficiency and stock coverage are currently balanced.</small></div>
                  <span className="preview-impact"><small>RECOMMENDED</small><strong>HOLD</strong></span>
                  <button type="button">Review →</button>
                </div>
              </section>

              <aside className="preview-card preview-signal-card">
                <div className="preview-card-head"><div><span>LIVE SIGNAL</span><strong>Cloud Runner</strong></div><span className="preview-live">● LIVE</span></div>
                <div className="preview-signal-number"><strong>6.8</strong><span>days to projected stockout</span></div>
                <div className="preview-mini-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
                <dl>
                  <div><dt>Demand forecast</dt><dd>+17%</dd></div>
                  <div><dt>Revenue at risk</dt><dd>EGP 18.4k</dd></div>
                  <div><dt>Confidence</dt><dd>High</dd></div>
                </dl>
              </aside>
            </div>
          </main>
        </div>
        <p className="product-preview-note">Illustrative decision view shown with Shopify + Meta connected.</p>
      </div>
    </section>
  );
}

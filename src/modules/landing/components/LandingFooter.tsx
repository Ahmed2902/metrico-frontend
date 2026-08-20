export function LandingFooter() {
  return (
    <footer id="cta" className="landing-footer">
      <div className="container-wide footer-content">
        <div className="footer-intro">
          <p className="eyebrow">One clearer decision before the next budget move</p>
          <h2>Stop optimizing ads in isolation.</h2>
          <p>Connect Shopify and Meta, then let inventory context change the way you think about paid demand.</p>
          <div className="footer-actions">
            <a className="button button-light" href="#top">Join early access</a>
            <a className="footer-text-link" href="#product">Explore the product →</a>
          </div>
        </div>

        <div className="footer-terminal" aria-label="Example recommendation summary">
          <div className="terminal-head"><span>DECISION READY</span><i /></div>
          <div className="terminal-product"><small>CLASSIC HOODIE / BLACK / XL</small><strong>Pause paid demand.</strong></div>
          <div className="terminal-grid">
            <div><span>Inventory</span><strong>37 units</strong></div>
            <div><span>Velocity</span><strong>14.2/day</strong></div>
            <div><span>ROAS</span><strong>4.2×</strong></div>
            <div><span>Coverage</span><strong>3 days</strong></div>
          </div>
          <div className="terminal-reason">Strong ad performance is accelerating a near-term stockout.</div>
        </div>
      </div>

      <div className="container-wide footer-bottom">
        <a className="brand-mark footer-brand" href="#top"><span className="brand-glyph" aria-hidden="true"><i /><i /><i /></span><span>Northstar</span></a>
        <span>Inventory-aware advertising decisions for Shopify merchants.</span>
        <div><a href="#">Privacy</a><a href="#">Terms</a><a href="#top">Back to top ↑</a></div>
      </div>
    </footer>
  );
}

export function LandingFooter() {
  return (
    <footer id="cta" className="landing-footer">
      <div className="container-wide footer-content">
        <div className="footer-copy">
          <p className="eyebrow">One clearer decision before the next budget move</p>
          <h2>Know what to do next.</h2>
          <p>Shopify tells you what you have. Meta tells you how your ads perform. Put both in the same decision.</p>
          <a className="button button-light" href="/signup">Create your workspace</a>
        </div>

        <div className="footer-convergence" aria-label="Shopify and Meta data converge into a recommendation">
          <div className="footer-source"><span>SHOPIFY</span><strong>37 units</strong><small>14.2 sold / day</small></div>
          <div className="footer-source"><span>META</span><strong>4.2× ROAS</strong><small>EGP 1,240 / day</small></div>
          <div className="footer-path" aria-hidden="true"><i /><span>◆</span><i /></div>
          <div className="footer-result"><span>DECISION READY</span><strong>PAUSE</strong><small>Stockout projected in 3 days</small></div>
        </div>
      </div>
      <div className="container-wide footer-bottom">
        <span>© 2026 Northstar</span>
        <span>Inventory-aware advertising decisions</span>
        <a href="/login">Merchant sign in →</a>
      </div>
    </footer>
  );
}

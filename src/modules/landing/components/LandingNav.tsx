export function LandingNav() {
  return (
    <header className="landing-nav-wrap">
      <nav className="landing-nav container-wide" aria-label="Primary navigation">
        <a className="brand-mark" href="#top" aria-label="Northstar home">
          <span className="brand-glyph" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </a>
        <div className="nav-links">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#intelligence">Decisions</a>
        </div>
        <div className="nav-actions">
          <div className="nav-connections" aria-label="Supported integrations">
            <span><i className="source-dot shopify-dot" /> Shopify</span>
            <span><i className="source-dot meta-dot" /> Meta</span>
          </div>
          <a className="text-link" href="#">Sign in</a>
          <a className="button button-primary button-small" href="#cta">Join early access</a>
        </div>
      </nav>
    </header>
  );
}

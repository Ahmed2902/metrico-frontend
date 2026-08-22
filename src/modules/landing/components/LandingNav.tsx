export function LandingNav() {
  return (
    <header className="landing-nav-wrap">
      <nav className="landing-nav container-wide" aria-label="Primary navigation">
        <a className="brand-mark" href="#top" aria-label="Northstar home">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </a>
        <div className="nav-links">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#intelligence">Decisions</a>
        </div>
        <div className="nav-actions">
          <div className="nav-status"><span>● SHOPIFY</span><span>● META</span></div>
          <a className="text-link" href="/login">Sign in</a>
          <a className="button button-dark" href="/signup">Get started</a>
        </div>
      </nav>
    </header>
  );
}

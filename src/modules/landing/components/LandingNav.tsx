export function LandingNav() {
  return (
    <header className="cinematic-nav-wrap">
      <nav className="container-cinematic cinematic-nav" aria-label="Primary navigation">
        <a className="cinematic-brand" href="#top" aria-label="Northstar home">
          <span className="cinematic-brand-mark" aria-hidden="true">◆</span>
          <strong>Northstar</strong>
        </a>

        <div className="cinematic-nav-links">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#decision-network">Intelligence</a>
        </div>

        <div className="cinematic-nav-actions">
          <a className="cinematic-nav-login" href="/login">Sign in</a>
          <a className="cinematic-nav-cta" href="/signup">Start with Shopify <span aria-hidden="true">↗</span></a>
        </div>
      </nav>
    </header>
  );
}

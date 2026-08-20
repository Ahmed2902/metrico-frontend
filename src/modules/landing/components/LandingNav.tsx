export function LandingNav() {
  return (
    <header className="landing-nav-wrap">
      <nav className="landing-nav container-wide" aria-label="Primary navigation">
        <a className="brand-mark" href="#top" aria-label="Home">
          <span className="brand-bars" aria-hidden="true"><i /><i /><i /></span>
          <span>Northstar</span>
        </a>
        <div className="nav-links">
          <a href="#product">Product</a>
          <a href="#how-it-works">How it works</a>
          <a href="#intelligence">Intelligence</a>
        </div>
        <div className="nav-actions">
          <a className="text-link" href="#">Sign in</a>
          <a className="button button-dark" href="#cta">Join early access</a>
        </div>
      </nav>
    </header>
  );
}

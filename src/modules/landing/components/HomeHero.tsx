import { SAMPLE_LABEL } from "../landing-sample-data";
import { TrackedLink } from "./TrackedLink";

/** The promise, two ways in, and the app itself on a laptop: the Home screen in demo mode, captured by `npm run capture:demo`. */
export function HomeHero() {
  return (
    <section id="top" className="hp-hero">
      <div className="lp-container">
        <div className="hp-hero-copy" data-reveal>
          <h1>Know what you keep.</h1>
          <p className="hp-lead">Your Shopify sales, ad spend, product costs and courier cash. In one honest profit number, with the next thing to do.</p>
          <div className="hp-actions">
            <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="hero_install_click" properties={{ origin: "hero" }}>Install on Shopify</TrackedLink>
            <TrackedLink className="hp-textlink" href="/#demo" event="hero_demo_click" properties={{ origin: "hero" }}>See the demo <span aria-hidden="true">›</span></TrackedLink>
          </div>
        </div>
        <figure className="hp-laptop" aria-label="The Metrico Home screen, shown with sample data">
          <div className="hp-laptop-screen">
            <img src="/demo/home-desktop.webp" alt="The Home screen: what to do first, net sales, ad spend, orders and net profit by day." width={2000} height={1250} fetchPriority="high" decoding="async" />
          </div>
          <div className="hp-laptop-base" aria-hidden="true" />
          <figcaption className="hp-note">{SAMPLE_LABEL}</figcaption>
        </figure>
      </div>
    </section>
  );
}

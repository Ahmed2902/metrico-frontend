import { InteractiveProductDemo } from "./InteractiveProductDemo";
import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="metrico-hero">
      <div className="metrico-hero-container">
        <div className="metrico-hero-copy">
          <p className="metrico-hero-eyebrow">Commerce intelligence. Clearer Shopify decisions.</p>
          <h1>Know what&apos;s working.<br />Know what to do next.</h1>
          <p className="metrico-hero-description">
            Understand Shopify sales, margins, refunds and stock. Connect TikTok Ads for campaign reporting and eligible, consented Purchase event delivery.
          </p>
          <div className="metrico-hero-actions">
            <TrackedLink className="metrico-hero-install" href="/install" event="hero_install_click" properties={{ origin: "hero" }}>
              Install on Shopify
            </TrackedLink>
            <TrackedLink className="metrico-hero-demo" href="#product" event="hero_demo_click" properties={{ origin: "hero" }}>
              Explore the interactive demo <span aria-hidden="true">↓</span>
            </TrackedLink>
          </div>
        </div>
        <InteractiveProductDemo />
      </div>
    </section>
  );
}

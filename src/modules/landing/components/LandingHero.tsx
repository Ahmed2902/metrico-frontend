import { InteractiveProductDemo } from "./InteractiveProductDemo";
import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="metrico-hero">
      <div className="metrico-hero-container">
        <div className="metrico-hero-copy">
          <p className="metrico-hero-eyebrow">Server-side tracking. Clearer Shopify decisions.</p>
          <h1>Know what&apos;s working.<br />Know what to do next.</h1>
          <p className="metrico-hero-description">
            Send consented shopping events to Meta and TikTok, and purchases to Google Ads.
            See your Shopify sales, ad spend and inventory together to know where to focus next.
          </p>
          <p className="metrico-hero-channels">Meta Conversions API (CAPI) · TikTok Events API · Google purchase tracking</p>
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

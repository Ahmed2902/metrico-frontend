import Link from "next/link";
import "../landing-dark.css";
import { HeroProductShot } from "./HeroProductShot";
import { TrackedLink } from "./TrackedLink";

export function LandingHero() {
  return (
    <section id="top" className="lp-hero">
      <div className="lp-hero-grid" aria-hidden="true" />
      <div className="lp-container">
        <div className="lp-hero-copy" data-reveal>
          <Link className="lp-announce" href="#feature-stage"><b>New</b> Money by stage: Bosta, Paymob and Kashier in Beta <span aria-hidden="true">→</span></Link>
          <h1><span>Know what&apos;s working.</span> <span>Know what to do <em>next</em>.</span></h1>
          <p className="lp-subline">
            Metrico turns your Shopify orders, costs, courier cash and ad spend into one honest profit statement, then points to the next decision.
          </p>
          <div className="lp-hero-actions">
            <TrackedLink className="lp-btn lp-btn-primary" href="/install" event="hero_install_click" properties={{ origin: "hero" }}>Install on Shopify</TrackedLink>
            <TrackedLink className="lp-btn lp-btn-secondary" href="/demo" event="hero_demo_click" properties={{ origin: "hero" }}>View demo</TrackedLink>
          </div>
        </div>
        <HeroProductShot />
      </div>
    </section>
  );
}

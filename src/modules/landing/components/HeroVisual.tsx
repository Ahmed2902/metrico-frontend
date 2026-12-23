import { SAMPLE_LABEL } from "../landing-sample-data";

/* The app itself, where the light streams meet: the Home screen in demo mode, captured by `npm run capture:demo`, fading out at the bottom. */
export function HeroVisual() {
  return (
    <div className="lp-hero-visual">
      <figure className="lp-hero-app" aria-label="The Metrico Home screen, shown with sample data">
        <div className="lp-appbar">
          <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="lp-apptitle">Metrico</span>
          <span className="lp-pill lp-pill-sample">{SAMPLE_LABEL}</span>
        </div>
        <picture>
          <source media="(max-width: 640px)" srcSet="/demo/home-mobile.webp" width={780} height={1688} />
          <img src="/demo/home-desktop.webp" alt="The Home screen: net sales, ad spend and orders, net profit by day, and where each 100 of sales goes." width={2000} height={1250} fetchPriority="high" decoding="async" />
        </picture>
      </figure>
    </div>
  );
}
